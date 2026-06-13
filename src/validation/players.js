import { Joi } from 'celebrate';

export const createPlayerSchema = Joi.object({
  full_name: Joi.string().max(255).required(),
  nickname: Joi.string().max(50).required(),
  dob: Joi.date().iso().optional().allow(null),
  nationality: Joi.string().max(100).optional().allow(null, ''),
  rating: Joi.number().min(0).max(100).optional(),
  bio: Joi.string().optional().allow(null, ''),
});

export const updatePlayerSchema = Joi.object({
  full_name: Joi.string().max(255).optional(),
  nickname: Joi.string().max(50).optional(),
  dob: Joi.date().iso().optional().allow(null),
  nationality: Joi.string().max(100).optional().allow(null, ''),
  rating: Joi.number().min(0).max(100).optional(),
  bio: Joi.string().optional().allow(null, ''),
}).min(1);

export const listPlayersSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  sort: Joi.string().valid('rating', 'nickname', 'full_name', 'created_at').default('created_at'),
  order: Joi.string().valid('asc', 'desc').default('desc'),
  nickname: Joi.string().max(50).optional(),
  nationality: Joi.string().max(100).optional(),
  minRating: Joi.number().min(0).max(100).optional(),
  discipline_id: Joi.number().integer().min(1).optional(),
});
