import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { ConflictError, UnauthorizedError } from '../errors/app-error';
import { IUserRepository, UserRecord } from '../repositories/interfaces';
import { LoginDto, RegisterDto } from '../validators/auth.validator';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

const BCRYPT_SALT_ROUNDS = 10;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string = '1h',
  ) {}

  async register(input: RegisterDto): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const existing = await this.userRepo.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    const created = await this.userRepo.create({
      name: input.name.trim(),
      email,
      passwordHash,
      // Registration always assigns USER regardless of caller input
      role: 'USER',
    });

    return this.buildAuthResult(created);
  }

  async login(input: LoginDto): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const user = await this.userRepo.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const matches = await bcrypt.compare(input.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.buildAuthResult(user);
  }

  private buildAuthResult(user: UserRecord): AuthResult {
    const options: SignOptions = {
      expiresIn: this.jwtExpiresIn as SignOptions['expiresIn'],
      subject: user.id,
    };
    const token = jwt.sign({ role: user.role }, this.jwtSecret, options);
    return {
      token,
      user: toPublicUser(user),
    };
  }
}
