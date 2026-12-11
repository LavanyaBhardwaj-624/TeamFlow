import './env.ts';
import redis from 'redis';
import { logger } from '../logging/index.ts';

const log = logger.child({ component: 'redis' });

const client = redis.createClient({
    username: 'default',
    password: process.env.redis_password,
    socket: {
        host: process.env.redis_url,
        port: Number(process.env.redis_port)
    }
});

client.on('ready', () => log.info({}, 'Redis connection ready'));
client.on('reconnecting', () => log.debug({}, 'Reconnecting to Redis'));
client.on('error', (error) => log.error({ err: error }, 'Redis client error'));

export default client;
