import { AuthService } from '../services/auth.service';
import { asyncHandler } from '../utils/async-handler';
import { LoginDto, RegisterDto } from '../validators/auth.validator';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = asyncHandler(async (req, res) => {
    const result = await this.authService.register(req.body as RegisterDto);
    res.status(201).json(result);
  });

  login = asyncHandler(async (req, res) => {
    const result = await this.authService.login(req.body as LoginDto);
    res.status(200).json(result);
  });
}
