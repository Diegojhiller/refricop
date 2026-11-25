// Error HTTP con código de estado. Se lanza desde controladores y lo captura el errorHandler central.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const httpError = (status, message) => new HttpError(status, message);
