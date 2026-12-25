import { Module } from '@nestjs/common';
import {
  AuthEmailTokensRepository,
  AuthRefreshTokensRepository,
  UsersRepository,
  AccountsRepository,
} from '@shared/repository';
import { JwtAuthProvider } from '@shared/providers/jwtAuth.provider';
import { SignInController } from './contexts/signIn/signIn.controller';
import { SignUpController } from './contexts/signUp/signUp.controller';
import { SignInService } from './contexts/signIn/signIn.service';
import { SignUpService } from './contexts/signUp/signUp.service';
import { EmailVerificationMailer } from '@shared/mail/verifyEmail.mailer';
import { EmailVerifyController } from './contexts/verify/verify.controller';
import { EmailVerificationController } from './contexts/verification/verification.controller';
import { PasswordForgotController } from './contexts/passwordForgot/passwordForgot.controller';
import { PasswordResetController } from './contexts/passwordReset/passwordReset.controller';
import { PasswordResetMailer } from '@shared/mail/passwordResetEmail.mailer';
import { SignoutController } from './contexts/signout/signout.controller';
import { RefreshController } from './contexts/refresh/refresh.controller';
import { RefreshService } from './contexts/refresh/refresh.service';
import { AdminPolicy } from '@shared/polices';
import { MeController } from './contexts/me/me.controller';
import { MeService } from './contexts/me/me.service';
import { ContactController } from './contexts/contact/contact.controller';
import { UpdateContactService } from './contexts/contact/contact.service';
import { MfaVerificationController } from './contexts/valide-mfa/mfa-verification.controller';
import { AdminMfaController } from './contexts/mfa/admin-mfa.controller';

@Module({
    imports: [],
    controllers: [
        SignInController,
        SignUpController,
        RefreshController,
        EmailVerificationController,
        EmailVerifyController,
        PasswordForgotController,
        PasswordResetController,
        SignoutController,
        AdminMfaController,
        MfaVerificationController,
        MeController,
        ContactController,
    ],
    providers: [
        UsersRepository,
        AccountsRepository,
        AuthRefreshTokensRepository,
        AuthEmailTokensRepository,
        JwtAuthProvider,
        EmailVerificationMailer,
        PasswordResetMailer,
        SignInService,
        SignUpService,
        RefreshService,
        AdminPolicy,
        MeService,
        UpdateContactService,
    ],
})
export class AuthModule { }
