// src/middleware/validate.js
/**
 * Request validation middleware using Joi schemas
 */
const Joi = require("joi");

const schemas = {
  register: Joi.object({
    phoneNumber: Joi.string().pattern(/^\+256[0-9]{9}$/).required()
      .messages({ "string.pattern.base": "Phone must be in format +256XXXXXXXXX" }),
    firstName: Joi.string().min(2).max(50).required(),
    lastName: Joi.string().min(1).max(50).allow("").optional(),
    pin: Joi.string().pattern(/^\d{4}$/).required()
      .messages({ "string.pattern.base": "PIN must be exactly 4 digits" }),
  }),

  login: Joi.object({
    phoneNumber: Joi.string().pattern(/^\+256[0-9]{9}$/).required(),
    pin: Joi.string().pattern(/^\d{4}$/).required(),
  }),

  sendMoney: Joi.object({
    recipientPhone: Joi.string().pattern(/^\+256[0-9]{9}$/).required(),
    amount: Joi.number().integer().min(500).max(5000000).required(),
    pin: Joi.string().pattern(/^\d{4}$/).required(),
  }),

  changePin: Joi.object({
    currentPin: Joi.string().pattern(/^\d{4}$/).required(),
    newPin: Joi.string().pattern(/^\d{4}$/).required(),
  }),

  deposit: Joi.object({
    amount: Joi.number().integer().min(1000).max(50000000).required(),
  }),

  loanRequest: Joi.object({
    amount: Joi.number().integer().min(10000).max(10000000).required(),
    tenor: Joi.number().integer().valid(1, 3, 6, 12).required(),
  }),

  billPayment: Joi.object({
    billerCode: Joi.string().required(),
    billerName: Joi.string().required(),
    accountRef: Joi.string().min(3).required(),
    amount: Joi.number().integer().min(1000).required(),
  }),

  merchantPayment: Joi.object({
    merchantCode: Joi.string().required(),
    merchantName: Joi.string().required(),
    amount: Joi.number().integer().min(500).required(),
    fee: Joi.number().integer().min(0).required(),
  }),

  buyAirtime: Joi.object({
    phone: Joi.string().pattern(/^\+256[0-9]{9}$/).required(),
    amount: Joi.number().integer().min(500).max(500000).required(),
  }),
};

function validate(schemaName) {
  return (req, res, next) => {
    const schema = schemas[schemaName];
    if (!schema) return next();

    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const errors = error.details.map((d) => d.message);
      return res.status(422).json({
        success: false,
        message: "Validation failed",
        errors,
      });
    }

    req.body = value;
    next();
  };
}

module.exports = { validate };
