import UserModel from '../model/User.model.js'
import { loginSchema, registerSchema } from '../schemas/auth.schema.js'
import { PasswordHelper } from '../utils/bcrypt.js'
import { JwtHelper } from '../utils/jwt.js'
import { apiResponse, apiResponseValidation } from '../utils/response.js'

class AuthController {
  
static async register(req, res, next) {
  const result = registerSchema.safeParse(req.body)

  if (!result.success) {
    return apiResponseValidation({ res, errors: result.error })
  }

  const { username, email, password } = result.data

  try {
    const normalizedEmail = email.trim().toLowerCase()

    const existingEmail = await UserModel.findOne({
      email: normalizedEmail
    })

    if (existingEmail) {
      return apiResponse({
        res,
        status: 409,
        message: 'Email sudah terdaftar',
        errors: {
          email: 'Email sudah digunakan. Silakan gunakan email lain.'
        }
      })
    }

    const newUser = await UserModel.create({
      username,
      email: normalizedEmail,
      password: await PasswordHelper.hash(password),
    })

    return apiResponse({
      res,
      status: 201,
      message: 'Register berhasil',
      data: {
        user: {
          _id: newUser._id,
          username: newUser.username,
          email: newUser.email,
        },
      },
    })
  } catch (error) {
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0]

      if (duplicateField === 'email') {
        return apiResponse({
          res,
          status: 409,
          message: 'Email sudah terdaftar',
          errors: {
            email: 'Email sudah digunakan. Silakan gunakan email lain.'
          }
        })
      }

      if (duplicateField === 'username') {
        return apiResponse({
          res,
          status: 409,
          message: 'Username sudah digunakan',
          errors: {
            username: 'Username sudah digunakan. Silakan pilih username lain.'
          }
        })
      }
    }

    return next(error)
    }
  }

static async login(req, res, next) {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    return apiResponseValidation({
      res,
      errors: result.error,
    });
  }

  const { email, password } = result.data;

  try {
    const user = await UserModel.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!user) {
      return apiResponse({
        res,
        status: 401,
        message: "Email atau password tidak valid",
      });
    }

    const passwordMatches = await PasswordHelper.compare(
      password,
      user.password
    );

    if (!passwordMatches) {
      return apiResponse({
        res,
        status: 401,
        message: "Email atau password tidak valid",
      });
    }

    const accessToken = JwtHelper.sign({
      sub: user._id.toString(),
    });

    return apiResponse({
      res,
      status: 200,
      message: "Login berhasil",
      data: {
        user: {
          _id: user._id,
          username: user.username,
          email: user.email,
        },
        access_token: accessToken,
        token_type: "Bearer",
      },
    });
  } catch (error) {
    return next(error);
  }
}
}

export default AuthController