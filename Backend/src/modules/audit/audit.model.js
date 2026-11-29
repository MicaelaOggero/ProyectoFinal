import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  empresa: { type: mongoose.Schema.Types.ObjectId, ref: 'Empresa', default: null, index: true },
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  accion: { type: String, required: true },
  recurso: { type: String, required: true },
  ruta: { type: String, required: true },
  campos: [String],
  cambios: [{ campo: String, anterior: mongoose.Schema.Types.Mixed, nuevo: mongoose.Schema.Types.Mixed, _id: false }],
  fecha: { type: Date, default: Date.now, index: true }
});
export default mongoose.model('AuditEvent', schema);
