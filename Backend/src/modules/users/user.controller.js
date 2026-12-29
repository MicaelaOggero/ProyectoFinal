import * as userService from "./user.service.js";
import User from './user.model.js';
import { auditChanges } from '../audit/audit.changes.js';

// Obtener todos los usuarios con rol 'user'
export const getUsers = async (req, res) => {
  try {
    const usuarios = await userService.getUsers(req.user.rol, req.user._id);
    res.json(usuarios);
  } catch (error) {
    console.error("❌ Error en controller.getUsers:", error);
    res.status(500).json({ error: "Error al obtener usuarios" });
  }
};

// Obtener un usuario por ID
export const getUserById = async (req, res) => {
  try {
    const usuario = await userService.getUserById(req.params.id);
    if (!usuario) return res.status(404).json({ error: "Usuario no encontrado" });
    res.json(usuario);
  } catch (error) {
    console.error("❌ Error en controller.getUserById:", error);
    res.status(500).json({ error: "Error al obtener usuario" });
  }
};

// Actualizar un usuario
export const updateUser = async (req, res) => {
  try {
    const anterior = await User.findById(req.params.id).select('nombre apellido habilidades').lean();
    const usuario = await userService.updateUser(req.params.id, req.body, {
      allowIncomplete: req.user.rol === 'admin'
    });
    if (!usuario) return res.status(404).json({ error: "Usuario no encontrado" });
    req.auditCambios = auditChanges(anterior, usuario, req.body);
    res.json({ message: "Usuario actualizado", usuario });
  } catch (error) {
    console.error("❌ Error en controller.updateUser:", error);
    res.status(500).json({ error: "Error al actualizar usuario" });
  }
};

// Eliminar un usuario
export const deleteUser = async (req, res) => {
  try {
    const usuario = await userService.deleteUser(req.params.id);
    if (!usuario) return res.status(404).json({ error: "Usuario no encontrado" });
    res.json({ message: "Usuario eliminado correctamente", usuario });
  } catch (error) {
    console.error("❌ Error en controller.deleteUser:", error);
    res.status(500).json({ error: "Error al eliminar usuario" });
  }
};

// Mostrar calendario de un desarrollador
export async function obtenerCalendario(req, res) {
  try {
    const { userId } = req.params;
    const { month } = req.query; // ej: "2025-09"

    const calendario = await userService.obtenerCalendarioService(userId, month);

    res.json({ calendario });
  } catch (error) {
    if (error.message === "Usuario no encontrado") {
      return res.status(404).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
}

// Editar calendario de un desarrollador
export const editarCalendario = async (req, res) => {
  try {
    const { userId } = req.params;
    const cambios = req.body; // 👈 ya es un array

    if (!Array.isArray(cambios)) {
      return res.status(400).json({ error: "El body debe ser un array de cambios" });
    }

    const dev = await userService.editarCalendarioService(userId, cambios);
    res.json({ message: "Calendario actualizado", calendario: dev.calendario });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Crear calendario y asignarlo a un usuario
export const crearCalendarioUsuario = async (req, res) => {
  try {
    const { userId } = req.params;
    const calendario = await userService.generarCalendarioAnual();

    const user = await userService.updateUser(userId, { calendario });
    res.json({ message: "Calendario asignado al usuario correctamente", user });
  } catch (error) {
    console.error("Error al asignar calendario al usuario:", error);
    res.status(500).json({ error: "Error al asignar calendario al usuario" });
  }
};

// Obtener candidatos disponibles para una tarea específica
export async function postCandidatosDisponiblesController(req, res) {
  try {
    const payload = req.body;

    const candidatos = await userService.buscarUsuariosDisponiblesParaTareaService(payload, req.user._id);

    return res.status(200).json({
      ok: true,
      message: "Candidatos disponibles obtenidos correctamente.",
      data: {
        tarea: {
          tareaId: payload?.tareaId,
          nombre: payload?.nombre,
          fechaEstimadaInicio: payload?.fechaEstimadaInicio,
          fechaEstimadaFin: payload?.fechaEstimadaFin,
          estimacionHoras: payload?.estimacionHoras,
        },
        total: candidatos.length,
        candidatos,
      },
    });
  } catch (error) {
    return res.status(error.status || 400).json({
      ok: false,
      message: error?.message || "Error al buscar candidatos disponibles.",
      error: String(error),
    });
  }
}
