import '../config/env.ts';
import { Logger } from './logger.ts';

export const logger = new Logger(process.env.LOG_LEVEL, { service: 'teamback' });
