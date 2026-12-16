import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo() {
    return { name: 'Korzinka API', version: '1.0.0', docs: '/docs' };
  }
}
