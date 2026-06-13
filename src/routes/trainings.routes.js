import { Router } from 'express';
import { celebrate, Joi, Segments } from 'celebrate';
import { listTrainings, getTraining, scheduleTraining, updateTraining, deleteTraining, getTrainingAttendance, setTrainingAttendance } from '../controllers/trainings.controller.js';

const router = Router();

/**
 * @swagger
 * /trainings:
 *   post:
 *     tags: [Trainings]
 *     summary: Schedule a training session (pr_schedule_training)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [team_id, staff_id, session_date, duration_minutes]
 *             properties:
 *               team_id: { type: integer }
 *               staff_id: { type: integer }
 *               session_date: { type: string, format: date-time }
 *               duration_minutes: { type: integer, minimum: 1 }
 *               focus: { type: string }
 *               notes: { type: string }
 *     responses:
 *       201:
 *         description: Training scheduled
 *       422:
 *         description: Trigger validation error
 */

router.get('/', listTrainings);
router.get('/:id', getTraining);
router.post('/', celebrate({
  [Segments.BODY]: Joi.object({
    team_id: Joi.number().integer().required(),
    staff_id: Joi.number().integer().required(),
    session_date: Joi.date().iso().required(),
    duration_minutes: Joi.number().integer().min(1).required(),
    focus: Joi.string().max(255).optional().allow(null, ''),
    notes: Joi.string().optional().allow(null, ''),
  }),
}), scheduleTraining);
router.patch('/:id', updateTraining);
router.delete('/:id', deleteTraining);

/**
 * @swagger
 * /trainings/{id}/attendance:
 *   get:
 *     tags: [Trainings]
 *     summary: Roster players with their attendance status for a session
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Attendance list }
 *   put:
 *     tags: [Trainings]
 *     summary: Bulk upsert attendance for a session
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               records:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     player_id: { type: integer }
 *                     status: { type: string, enum: [present, absent, excused] }
 *     responses:
 *       200: { description: Updated }
 */
router.get('/:id/attendance', getTrainingAttendance);
router.put('/:id/attendance', celebrate({
  [Segments.BODY]: Joi.object({
    records: Joi.array().items(Joi.object({
      player_id: Joi.number().integer().required(),
      status: Joi.string().valid('present', 'absent', 'excused').required(),
    })).required(),
  }),
}), setTrainingAttendance);

export default router;
