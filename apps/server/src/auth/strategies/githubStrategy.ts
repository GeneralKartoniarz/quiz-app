import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-github2';

export interface GitHubUserProfile {
  providerId: string;
  email: string;
  username: string;
}

@Injectable()
export class GitHubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor() {
    super({
      clientID: process.env.GITHUB_CLIENT_ID ?? '',
      clientSecret: process.env.GITHUB_CLIENT_SECRET ?? '',
      callbackURL:
        process.env.GITHUB_CALLBACK_URL ??
        'http://localhost:3000/auth/github/callback',
      scope: ['user:email'],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: (error: unknown, user?: GitHubUserProfile) => void,
  ): void {
    const primaryEmail =
      profile.emails?.[0]?.value ??
      `${profile.username}@users.noreply.github.com`;
    const userPayload: GitHubUserProfile = {
      providerId: profile.id,
      email: primaryEmail,
      username: profile.username ?? profile.displayName ?? `gh_${profile.id}`,
    };

    done(null, userPayload);
  }
}
