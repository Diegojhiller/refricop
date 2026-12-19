import { RepairWork, FinanceTransaction } from '../models/index.js';

// Única fuente de verdad para los números de facturación.
// Dashboard y Finanzas usan esta misma función, así nunca muestran cifras distintas.
//
// Definiciones:
//  - Ingreso de una orden: su totalCost, en el mes de su finishedAt (fecha en que se finalizó).
//  - Movimientos manuales: Ingreso suma, Egreso resta, en el mes de su fecha.
export const startOfMonth = (date = new Date()) => new Date(date.getFullYear(), date.getMonth(), 1);

export const computeFinanceSummary = async (now = new Date()) => {
  const monthStart = startOfMonth(now);

  const completedWorks = await RepairWork.findAll({
    where: { status: 'Finalizado' },
    attributes: ['id', 'totalCost', 'finishedAt', 'updatedAt', 'equipmentType']
  });
  const manualTransactions = await FinanceTransaction.findAll({ order: [['date', 'DESC']] });

  const workDate = (w) => new Date(w.finishedAt || w.updatedAt);
  const inMonth = (d) => d >= monthStart && d <= now;
  const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const trendMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    return {
      month: monthKey(date),
      worksIncome: 0,
      manualIncome: 0,
      isCurrentMonth: index === 5
    };
  });
  const trendByMonth = new Map(trendMonths.map(item => [item.month, item]));

  let worksMonth = 0, worksTotal = 0;
  const byEquipment = {};
  for (const w of completedWorks) {
    const cost = parseFloat(w.totalCost) || 0;
    worksTotal += cost;
    const date = workDate(w);
    const trend = trendByMonth.get(monthKey(date));
    if (trend && date <= now) trend.worksIncome += cost;
    if (inMonth(date)) {
      worksMonth += cost;
      const key = w.equipmentType || 'Otro';
      byEquipment[key] = byEquipment[key] || { category: key, count: 0, total: 0 };
      byEquipment[key].count += 1;
      byEquipment[key].total += cost;
    }
  }

  let manualIncomeMonth = 0, manualExpenseMonth = 0, manualNetTotal = 0;
  for (const t of manualTransactions) {
    const amt = parseFloat(t.amount) || 0;
    const isIncome = t.type === 'Ingreso';
    const date = new Date(t.date);
    const trend = trendByMonth.get(monthKey(date));
    if (isIncome && trend && date <= now) trend.manualIncome += amt;
    manualNetTotal += isIncome ? amt : -amt;
    if (inMonth(date)) {
      if (isIncome) manualIncomeMonth += amt;
      else manualExpenseMonth += amt;
    }
  }

  const monthIncome = worksMonth + manualIncomeMonth;
  const monthNet = monthIncome - manualExpenseMonth;
  const round = (n) => Math.round(n * 100) / 100;

  return {
    month: {
      income: round(monthIncome),           // órdenes finalizadas + ingresos manuales
      worksIncome: round(worksMonth),
      manualIncome: round(manualIncomeMonth),
      expenses: round(manualExpenseMonth),
      net: round(monthNet),
      worksCount: Object.values(byEquipment).reduce((s, e) => s + e.count, 0),
      byEquipment: Object.values(byEquipment).sort((a, b) => b.total - a.total)
    },
    historicNet: round(worksTotal + manualNetTotal),
    finishedWorksCount: completedWorks.length,
    monthlyTrend: trendMonths.map(item => ({
      ...item,
      income: round(item.worksIncome + item.manualIncome),
      worksIncome: round(item.worksIncome),
      manualIncome: round(item.manualIncome)
    })),
    manualTransactions
  };
};
