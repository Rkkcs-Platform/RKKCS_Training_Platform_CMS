export interface ChallengeGenerationSettings {
  codeCount: number;
  codeLength: number;
  isAutoRandomCodeCount: boolean;
  generateTime?: string;
  supplementEnabled?: boolean;
  supplementCodeCount?: number;
  supplementGenerateTime?: string;
  supplementIsAutoRandomCodeCount?: boolean;
}


export interface UpdateChallengeSetting {
    codeCount: number;
    codeLength: number;
    isAutoRandomCodeCount: boolean;
    generateTime: string;
    supplementEnabled?: boolean;
    supplementCodeCount?: number;
    supplementGenerateTime?: string;
    supplementIsAutoRandomCodeCount?: boolean;
}

export const defaultSetting: ChallengeGenerationSettings = {
    codeCount: 20,
    codeLength: 10,
    isAutoRandomCodeCount: false,
    supplementEnabled: false,
    supplementCodeCount: 10,
    supplementGenerateTime: '14:00',
    supplementIsAutoRandomCodeCount: false,
} as ChallengeGenerationSettings;