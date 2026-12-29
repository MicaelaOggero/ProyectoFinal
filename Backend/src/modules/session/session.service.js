import * as sessionDao from "./session.dao.js";
import { findUsersByRole } from "../users/user.dao.js";
import { createHash, generateToken, isValidPassword } from "../../utils/utils.js";
import { findByAdmin } from "../projects/project.dao.js";
import passport from "passport";
import jwt from "jsonwebtoken";
import { sendEmail, isMailConfigured } from '../../utils/mailer.js';
import User from '../users/user.model.js';
import Project from '../projects/project.model.js';
import Task from '../task/task.model.js';
import Assignment from '../assignment/assignment.model.js';
import Notification from '../notifications/notification.model.js';
import { getProfileCompletion } from '../../utils/profileCompletion.js';

// Registrar un nuevo usuario
export const registerUser = async (data, { empresa = null } = {}) => {
  const userExists = await sessionDao.findByEmail(data.email);
  if (userExists) throw { status: 409, message: "Ya existe un usuario con ese Email" };

  const { nombre, apellido, dni, email, password, habilidades, aniosExperiencia, costoPorHora } = data;
  return await sessionDao.createUser({
    nombre, apellido, dni, email, password: createHash(password), habilidades,
    aniosExperiencia, costoPorHora, rol: 'user', empresa
  });
};


// Iniciar sesión de usuario
export const loginUser = async (email, password) => {
  const user = await sessionDao.findByEmail(email);
  if (!user) throw { status: 404, message: "Usuario no encontrado" };

  if (!user.password) {
    throw { status: 400, message: "Este usuario no tiene contraseña (probablemente login con Google)" };
  }

  const validPassword = await isValidPassword(user, password);
  if (!validPassword) throw { status: 403, message: "Contraseña incorrecta" };

  if (user.rol === 'user') {
    const completion = getProfileCompletion(user);
    await User.updateOne({ _id: user._id }, {
      $set: {
        perfilCompleto: completion.perfilCompleto,
        primerInicioSesion: false
      }
    });
  }

  const token = generateToken(user);
  return { user, token };
};

// Cerrar sesión de usuario
export const logoutUser = async (res) => {
  // Limpia la cookie
  res.clearCookie("cookieToken", {
    httpOnly: true,
    secure: false, // true en producción con HTTPS
    sameSite: "lax"
  });
  return true;
};

// Restablecer contraseña
export const resetPassword = async ({ email, password }) => {
  const user = await sessionDao.findByEmail(email);
  if (!user) throw { status: 404, message: "Usuario no encontrado" };

  return await sessionDao.updatePassword(user._id, createHash(password));
};

const buildPasswordResetToken = (user, expiresIn = "1h") => {
  return jwt.sign(
    { _id: user._id, email: user.email, purpose: "password_reset" },
    process.env.JWT_SECRET,
    { expiresIn }
  );
};

const sendPasswordResetEmail = async ({ email, token }) => {
  const resetUrlBase = process.env.FRONTEND_RESET_URL;

  if (!isMailConfigured() || !resetUrlBase) {
    throw { status: 500, message: "Servicio de email no configurado" };
  }

  const resetLink = `${resetUrlBase}?token=${encodeURIComponent(token)}`;

  await sendEmail({
    to: email,
    subject: "Restablecer contraseña",
    text: `Usá este enlace para restablecer tu contraseña: ${resetLink}`,
  });


};

export const requestPasswordReset = async (email) => {
  if (!email) throw { status: 400, message: "Email requerido" };

  const user = await sessionDao.findByEmail(email);
  if (!user) return { message: "Si el email existe, se enviará un enlace" };

  if (!user.password) {
    throw { status: 400, message: "Este usuario no tiene contraseña" };
  }

  const token = buildPasswordResetToken(user);
  await sendPasswordResetEmail({ email: user.email, token });

  return { message: "Email de restablecimiento enviado" };
};

export const confirmPasswordReset = async ({ token, password }) => {
  if (!token || !password) {
    throw { status: 400, message: "Token y password son requeridos" };
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw { status: 403, message: "Token inválido o expirado" };
  }

  if (payload.purpose !== "password_reset") {
    throw { status: 403, message: "Token inválido" };
  }

  const user = await sessionDao.findByEmail(payload.email);
  if (!user) throw { status: 404, message: "Usuario no encontrado" };

  await sessionDao.updatePassword(user._id, createHash(password));
  return { message: "Contraseña actualizada" };
};

// Obtener perfil de usuario
export const getProfile = async (userId) => {
  if (!userId) throw { status: 401, message: "No autorizado" };

  const user = await sessionDao.findById(userId, "-password -fechaCreacion");
  if (!user) throw { status: 404, message: "Usuario no encontrado" };

  const completion = getProfileCompletion(user);
  if (user.rol === 'user') {
    await User.updateOne({ _id: userId }, {
      $set: {
        perfilCompleto: completion.perfilCompleto,
        primerInicioSesion: false
      }
    });
  }
  return { ...user, perfilCompleto: user.rol === 'user' ? completion.perfilCompleto : user.perfilCompleto };
};

// Actualizar perfil de usuario
export const updateMe = async (userId, data) => {
  if (!userId) throw { status: 401, message: "No autorizado" };
  const allowed = ['nombre', 'apellido', 'dni', 'habilidades', 'aniosExperiencia'];
  const safeData = Object.fromEntries(allowed.filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]]));
  const current = await sessionDao.findById(userId);
  if (!current) throw { status: 404, message: 'Usuario no encontrado' };
  const updated = await sessionDao.updateUser(userId, safeData);
  const completion = getProfileCompletion(updated);
  return await sessionDao.updateUser(userId, {
    perfilCompleto: current.rol === 'user' ? completion.perfilCompleto : current.perfilCompleto,
    ...(current.rol === 'user' && completion.perfilCompleto ? { primerInicioSesion: false } : {})
  });
};

// Obtener datos del dashboard según el rol
export async function getDashboardData(user) {
  try {
    const payload = { user };

    if (user.rol === "admin") {
      const projects = await findByAdmin(user._id);
      const admin = await sessionDao.findById(user._id);
      if (!admin || admin.rol !== 'admin') throw new Error('No autorizado');
      const users = await findUsersByRole("user", admin.empresa ?? null);

      payload.projects = projects;
      payload.users = users;
    } else if (user.rol === "user") {
      payload.message = "Usar rutas /profile y /me para datos específicos";
    }

    return payload;
  } catch (err) {
    console.error("Error en getDashboardData:", err);
    throw err; // lo propaga al controller
  }
}

// Datos consolidados del espacio de trabajo de un desarrollador.
export async function getDeveloperDashboardData(userId, month) {
  const user = await User.findById(userId)
    .select('_id nombre apellido email rol empresa calendario')
    .lean();

  if (!user || user.rol !== 'user') {
    throw { status: 403, message: 'Solo los desarrolladores pueden acceder a este dashboard' };
  }

  const tasks = await Task.find({ desarrolladorAsignado: user._id })
    .populate('proyecto', 'nombre descripcion fechaInicioEstimada fechaFinEstimada prioridad estado')
    .sort({ fechaEstimadaFin: 1, fechaCreacion: -1 })
    .lean();

  const projectIds = [...new Set(tasks.map(task => task.proyecto?._id).filter(Boolean).map(String))];
  const projects = await Project.find({ _id: { $in: projectIds }, empresa: user.empresa ?? null }).lean();
  const projectById = new Map(projects.map(project => [String(project._id), project]));

  const projectSummaries = projects.map(project => {
    const projectTasks = tasks.filter(task => String(task.proyecto?._id) === String(project._id));
    const estimated = projectTasks.reduce((total, task) => total + (Number(task.tiempoEstimadoHoras) || 0), 0);
    const invested = projectTasks.reduce((total, task) => total + (Number(task.tiempoInvertidoHoras) || 0), 0);
    return {
      ...project,
      progreso: estimated > 0 ? Math.min(100, Math.round((invested / estimated) * 100)) : 0,
      tareasTotal: projectTasks.length,
      tareasCompletadas: projectTasks.filter(task => task.estado === 'completada').length
    };
  });

  const now = new Date();
  const upcomingDeadlines = tasks
    .filter(task => task.fechaEstimadaFin && new Date(task.fechaEstimadaFin) >= now && task.estado !== 'completada')
    .slice(0, 5)
    .map(task => ({ _id: task._id, descripcion: task.descripcion, fechaEstimadaFin: task.fechaEstimadaFin, prioridad: task.prioridad, estado: task.estado, proyecto: task.proyecto }));

  const monthPrefix = /^\d{4}-\d{2}$/.test(month || '') ? month : `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const [year, monthNumber] = monthPrefix.split('-').map(Number);
  const startOfMonth = new Date(Date.UTC(year, monthNumber - 1, 1));
  const startOfNextMonth = new Date(Date.UTC(year, monthNumber, 1));
  const calendar = (user.calendario || []).filter(entry => {
    const date = new Date(entry.fecha);
    return date >= startOfMonth && date < startOfNextMonth;
  });
  const assignments = await Assignment.find({ desarrollador: user._id, 'dias.fecha': { $gte: startOfMonth, $lt: startOfNextMonth } })
    .select('tarea proyecto dias horasTotales').lean();
  const calendarTasks = assignments.flatMap(assignment => assignment.dias
    .filter(day => new Date(day.fecha) >= startOfMonth && new Date(day.fecha) < startOfNextMonth)
    .map(day => ({ fecha: day.fecha, horasAsignadas: day.horasAsignadas, tarea: assignment.tarea, proyecto: projectById.get(String(assignment.proyecto)) || assignment.proyecto })));

  const notifications = await Notification.find({ receptor: user._id, leida: false })
    .sort({ creadaEn: -1 }).limit(5)
    .select('_id tipo titulo mensaje creadaEn proyecto tarea').lean();

  return {
    usuario: user,
    proyectos: projectSummaries,
    tareas: {
      todas: tasks,
      pendientes: tasks.filter(task => task.estado === 'pendiente'),
      enProgreso: tasks.filter(task => task.estado === 'en curso'),
      completadas: tasks.filter(task => task.estado === 'completada')
    },
    proximosVencimientos: upcomingDeadlines,
    calendario: { mes: monthPrefix, disponibilidad: calendar, tareas: calendarTasks },
    notificaciones: notifications,
    resumen: {
      proyectosAsignados: projectSummaries.length,
      tareasPendientes: tasks.filter(task => !['completada', 'cancelada'].includes(task.estado)).length,
      tareasCompletadas: tasks.filter(task => task.estado === 'completada').length,
      horasTrabajadas: tasks.reduce((total, task) => total + (Number(task.tiempoInvertidoHoras) || 0), 0)
    }
  };
}


// Google OAuth - Iniciar login con Google
export const googleAuth = () => passport.authenticate("google", { scope: ["profile", "email"] });

export const googleCallback = (req, res, next) => {
  passport.authenticate("google", {}, (err, user, info) => {
    if (err) return next(err);
    if (!user) {
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:8081';
      const loginUrl = new URL('/login', frontendUrl);
      loginUrl.searchParams.set('error', info?.code || 'GOOGLE_LOGIN_FAILED');
      return res.redirect(loginUrl.toString());
    }

    // generamos token
    const accessToken = generateToken(user);
    res.cookie("cookieToken", accessToken, {
      httpOnly: true,
      secure: false, // true en producción con HTTPS
      sameSite: "lax"
    });

    // redirige al frontend a la página intermedia
    res.redirect("http://localhost:8081/google-callback");
  })(req, res, next);
};

