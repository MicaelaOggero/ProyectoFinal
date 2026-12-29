import User from '../modules/users/user.model.js';
import { getProfileCompletion } from '../utils/profileCompletion.js';

export async function requireCompleteProfile(req, res, next) {
  try {
    if (req.user?.rol !== 'user') return next();
    const user = await User.findById(req.user._id)
      .select('rol nombre apellido costoPorHora email dni habilidades aniosExperiencia calendario perfilCompleto primerInicioSesion')
      .lean();
    const completion = getProfileCompletion(user);
    if (!completion.perfilCompleto) {
      return res.status(403).json({ error: 'Perfil incompleto', code: 'PROFILE_INCOMPLETE', perfilCompleto: false, faltantes: completion.faltantes });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
