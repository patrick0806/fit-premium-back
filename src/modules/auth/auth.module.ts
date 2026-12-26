import { OwnerAccountPolicy } from '@shared/polices/ownerAccount.policy';
import { AuthMfaRepository } from '@shared/repository';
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
import { ContactChangedMailer } from '@shared/mail/contactChanged.mailer';
import { LegalAcceptanceService } from '@shared/legal/legalAcceptance.service';
import { LegalAcceptancesRepository } from '@shared/repository/legalAcceptances.repository';
import { LegalAcceptanceController } from './contexts/legalAcceptance/legalAcceptance.controller';
import { MeController } from './contexts/me/me.controller';
import { MeService } from './contexts/me/me.service';
import { ContactController } from './contexts/contact/contact.controller';
import { UpdateContactService } from './contexts/contact/contact.service';
import { PasswordController } from './contexts/password/password.controller';
import { ChangePasswordService } from './contexts/password/password.service';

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
        MeController,
        ContactController,
        PasswordController,
        LegalAcceptanceController,
    ],
    providers: [
        UsersRepository,
        AccountsRepository,
        AuthRefreshTokensRepository,
        AuthEmailTokensRepository,
        AuthMfaRepository,
        OwnerAccountPolicy,
        JwtAuthProvider,
        EmailVerificationMailer,
        PasswordResetMailer,
        ContactChangedMailer,
        SignInService,
        SignUpService,
        RefreshService,
        MeService,
        LegalAcceptancesRepository,
        LegalAcceptanceService,
        UpdateContactService,
        ChangePasswordService,
    ],
})
export class AuthModule { }
