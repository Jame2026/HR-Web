export class PublicService {
  async getPublicSystemInfo() {
    return {
      system: 'HRSystem Enterprise',
      version: '1.0.0',
      status: 'operational',
    };
  }
}

export const publicService = new PublicService();
