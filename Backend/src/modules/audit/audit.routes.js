import { Router } from 'express';
import { authAdmin } from '../../middlewares/auth.js';
import AuditEvent from './audit.model.js';

const router = Router();
router.get('/', authAdmin, async (req, res, next) => {
  try {
    const filter = req.user.empresa ? { empresa: req.user.empresa } : { empresa: null, usuario: req.user._id };
    if (['Proyecto', 'Tarea', 'Asignación', 'Persona'].includes(req.query.recurso)) filter.recurso = req.query.recurso;
    if (req.query.desde || req.query.hasta) {
      const from = req.query.desde ? new Date(`${req.query.desde}T00:00:00-03:00`) : null;
      const to = req.query.hasta ? new Date(`${req.query.hasta}T23:59:59.999-03:00`) : null;
      if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())) || (from && to && from > to)) return res.status(400).json({ error: 'Rango de fechas inválido' });
      filter.fecha = {};
      if (from) filter.fecha.$gte = from;
      if (to) filter.fecha.$lte = to;
    }
    const eventos = await AuditEvent.find(filter).populate('usuario', 'nombre apellido email').sort({ fecha: -1, _id: -1 }).limit(200).lean();
    return res.json({ eventos });
  } catch (error) { return next(error); }
});
export default router;
