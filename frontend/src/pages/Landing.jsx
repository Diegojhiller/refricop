import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Snowflake, WashingMachine, ShieldCheck, Camera, CalendarCheck, Phone, MessageCircle, Mail, MapPin, Clock } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import BrandMark from '../components/BrandMark';
import api from '../api/axios';
import { BUSINESS, whatsappLink } from '../config/business';

const Landing = () => {
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    api.get('/reviews')
      .then(({ data }) => setReviews(data))
      .catch(() => { /* las reseñas son opcionales */ });
  }, []);

  const waLink = whatsappLink('Hola Refricop, quiero consultar por un servicio técnico.');
  const hasContact = BUSINESS.phone || BUSINESS.whatsapp || BUSINESS.email || BUSINESS.serviceArea;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <nav className="landing-nav">
        <Link to="/" style={{ color: 'inherit' }}><BrandMark size={18} /></Link>
        <div className="landing-nav-actions">
          <ThemeToggle />
          <Link to="/login" className="btn-secondary hide-mobile">Iniciar sesión</Link>
          <Link to="/reservar" className="btn-primary">Pedir turno</Link>
        </div>
      </nav>

      {/* Hero */}
      <header className="landing-hero animate-fade-in">
        <h1>Reparamos tu aire y tu lavarropas <span>a domicilio</span></h1>
        <p>
          Service técnico de aires acondicionados split y de ventana, y lavarropas de carga frontal.
          Pedí tu turno online en un minuto: un técnico te confirma la visita y te pasa el presupuesto antes de reparar.
        </p>
        <div className="landing-cta">
          <Link to="/reservar" className="btn-primary">Pedir turno online</Link>
          {waLink && (
            <a href={waLink} target="_blank" rel="noreferrer" className="btn-primary whatsapp-btn">
              <MessageCircle size={18} style={{ marginRight: 8 }} /> Escribinos por WhatsApp
            </a>
          )}
        </div>
      </header>

      {/* Servicios */}
      <section id="servicios" className="landing-section">
        <h2>Servicios</h2>
        <p className="section-lead">Trabajamos sobre las marcas más comunes del mercado, con repuestos de calidad.</p>
        <div className="landing-grid">
          <div className="glass-panel">
            <Snowflake size={34} color="var(--accent-cyan)" style={{ marginBottom: 14 }} />
            <h3>Aires acondicionados</h3>
            <ul>
              <li>Split y de ventana</li>
              <li>Carga de gas y detección de fugas</li>
              <li>Limpieza integral y mantenimiento</li>
              <li>Equipos que no enfrían, gotean o no encienden</li>
            </ul>
          </div>
          <div className="glass-panel">
            <WashingMachine size={34} color="var(--accent-blue)" style={{ marginBottom: 14 }} />
            <h3>Lavarropas de carga frontal</h3>
            <ul>
              <li>No centrifuga, no desagota o no carga agua</li>
              <li>Cambio de bomba, blocapuerta y rulemanes</li>
              <li>Ruidos fuertes y pérdidas de agua</li>
              <li>Fallas de placa y errores en pantalla</li>
            </ul>
          </div>
          <div className="glass-panel">
            <ShieldCheck size={34} color="var(--success)" style={{ marginBottom: 14 }} />
            <h3>Trabajo garantizado</h3>
            <p>{BUSINESS.warranty}. Te entregamos un comprobante con el detalle de lo que se cambió y lo que se cobró.</p>
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="landing-section">
        <h2>¿Cómo funciona?</h2>
        <p className="section-lead">Sin llamadas ni esperas: todo el seguimiento queda registrado.</p>
        <div className="landing-grid">
          <div className="glass-panel">
            <span className="step-number">1</span>
            <h3><CalendarCheck size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />Pedís el turno</h3>
            <p>Elegís día y horario, contás qué le pasa al equipo y nos dejás tu dirección.</p>
          </div>
          <div className="glass-panel">
            <span className="step-number">2</span>
            <h3><Phone size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />Te confirmamos</h3>
            <p>Un técnico revisa la solicitud, te contacta y confirma la visita.</p>
          </div>
          <div className="glass-panel">
            <span className="step-number">3</span>
            <h3><Camera size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />Reparamos con evidencia</h3>
            <p>Diagnóstico, presupuesto y fotos del trabajo. Si creás tu cuenta, ves el historial de tus equipos.</p>
          </div>
        </div>
      </section>

      {/* Opiniones */}
      {reviews.length > 0 && (
        <section id="opiniones" className="landing-section">
          <h2>Lo que dicen nuestros clientes</h2>
          <p className="section-lead">Opiniones reales de clientes con servicios completados.</p>
          <div className="landing-grid">
            {reviews.slice(0, 3).map((rev) => (
              <div key={rev.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div style={{ color: 'var(--warning)', fontSize: '1.2rem', marginBottom: 8 }} aria-label={`${rev.rating} de 5 estrellas`}>
                    {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                  </div>
                  {rev.comment && <p style={{ fontStyle: 'italic' }}>"{rev.comment}"</p>}
                </div>
                <strong style={{ fontSize: '0.85rem', color: 'var(--accent-cyan)' }}>— {rev.Client?.name || 'Cliente de Refricop'}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Contacto */}
      <section id="contacto" className="landing-section">
        <div className="landing-grid">
          <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
            <h2 style={{ textAlign: 'left', fontSize: '1.6rem', marginBottom: 0 }}>¿Tu equipo dejó de funcionar?</h2>
            <p className="muted-text" style={{ fontSize: '1rem', lineHeight: 1.6 }}>
              Pedí tu turno ahora o creá una cuenta para seguir el estado de tus reparaciones y dejar tu opinión.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/reservar" className="btn-primary">Pedir turno</Link>
              <Link to="/register" className="btn-secondary">Crear cuenta</Link>
            </div>
          </div>
          <div className="glass-panel">
            <h3 style={{ marginBottom: 16 }}>Contacto y horarios</h3>
            <div className="contact-list">
              {BUSINESS.phone && <div><Phone size={18} /> <a href={`tel:${BUSINESS.phone.replace(/[^\d+]/g, '')}`}>{BUSINESS.phone}</a></div>}
              {waLink && <div><MessageCircle size={18} /> <a href={waLink} target="_blank" rel="noreferrer">WhatsApp</a></div>}
              {BUSINESS.email && <div><Mail size={18} /> <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a></div>}
              {BUSINESS.serviceArea && <div><MapPin size={18} /> {BUSINESS.serviceArea}</div>}
              <div><Clock size={18} /> {BUSINESS.hours}</div>
              {!hasContact && (
                <p style={{ fontSize: '0.88rem' }}>
                  También podés dejarnos una consulta desde la <Link to="/reservar">página de turnos</Link>.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <BrandMark size={12} />
        <nav aria-label="Secciones">
          <a href="#servicios">Servicios</a>
          <a href="#como-funciona">Cómo funciona</a>
          <a href="#contacto">Contacto</a>
          <Link to="/login">Acceso clientes y técnicos</Link>
        </nav>
        <span>© {new Date().getFullYear()} {BUSINESS.name}. {BUSINESS.tagline}.</span>
      </footer>
    </div>
  );
};

export default Landing;
