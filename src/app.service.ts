import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo() {
    return { name: 'Korzinka API', version: '1.1.0', docs: '/docs' };
  }
}
