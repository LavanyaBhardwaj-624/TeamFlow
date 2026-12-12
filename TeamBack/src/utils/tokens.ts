import '../config/env.ts'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'
import { type CookieOptions, type Response } from 'express'
import redis from '../config/redis.ts'

const ACCESS_KEY = (process.env.ACCESS_KEY || process.env.Access_Key) as string
const REFRESH_KEY = (process.env.REFRESH_KEY || process.env.Refresh_Key) as string

const ACCESS_TTL = '15m'
export const REFRESH_TTL_SEC = 7 * 24 * 60 * 60 // 7 Days
const REFRESH_COOKIE = 'refreshToken'
const isProduction = process.env.NODE_ENV === 'production'
const configuredSameSite = process.env.SSite?.trim().toLowerCase() || 'none'
if (isProduction && configuredSameSite !== 'none' && configuredSameSite !== 'lax') {
  throw new Error('SSite must be lax or none')
}
const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction && configuredSameSite === 'none' ? 'none' : 'lax',
  path: '/',
}

export const refreshKey = (userId: string, jti: string) => `refresh:${userId}:${jti}`

export const signAccessToken = (userId: string) =>
  jwt.sign({ Id: userId }, ACCESS_KEY, { expiresIn: ACCESS_TTL })

export const verifyAccessToken = (token: string): string => {
  const payload = jwt.verify(token, ACCESS_KEY) as JwtPayload
  if (typeof payload.Id !== 'string' || !payload.Id) {
    throw new jwt.JsonWebTokenError('Invalid access token payload')
  }
  return payload.Id
}

export const issueRefreshToken = async (userId: string) => {
  const jti = randomUUID()
  const token = jwt.sign({ Id: userId, jti }, REFRESH_KEY, { expiresIn: REFRESH_TTL_SEC })
  await redis.set(refreshKey(userId, jti), '1', { EX: REFRESH_TTL_SEC })
  return token
}
 
export const revokeAllForUser = async (userId: string) => {
  for await (const key of redis.scanIterator({ MATCH: `refresh:${userId}:*`, COUNT: 100 })) {
    await redis.del(key)
  }
}

export const revokeRefreshToken = async (token: string) => {
  let payload: JwtPayload
  try {
    payload = jwt.verify(token, REFRESH_KEY) as JwtPayload
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return
    throw err
  }
  const userId = payload.Id ?? payload.sub
  if (typeof userId === 'string' && typeof payload.jti === 'string') {
    await redis.del(refreshKey(userId, payload.jti))
  }
}

export const rotateRefreshToken = async (token: string) => {
  const payload = jwt.verify(token, REFRESH_KEY) as JwtPayload // throws if bad/expired
  const userId = payload.Id as string
  const jti = payload.jti as string
 
  
  const removed = await redis.del(refreshKey(userId, jti))
  if (removed === 0) {
    // Valid signature but not in Redis => revoked or already used (possible theft).
    await revokeAllForUser(userId)
    throw new Error('Refresh token reuse or revoked')
  }
 
  return {
    userId,
    accessToken: signAccessToken(userId),
    refreshToken: await issueRefreshToken(userId),
  }
}

export const setRefreshCookie = (res: Response, token: string) => {
  res.cookie(REFRESH_COOKIE, token, {
    ...refreshCookieOptions,
    maxAge: REFRESH_TTL_SEC * 1000,
  })
}

export const clearRefreshCookie = (res: Response) => {
  res.clearCookie(REFRESH_COOKIE, refreshCookieOptions)
}
