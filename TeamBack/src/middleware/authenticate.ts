
import '../config/env.ts'
import { type Request , type Response , type NextFunction } from 'express'
import jwt, { type JwtPayload} from 'jsonwebtoken'
import { logger } from '../logging/index.ts'

const log = logger.child({ component: 'authentication' })

declare global {
namespace Express {
  interface Request{
      userId? : string
  }
}
}


export const authenticate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  // 1. Try the access token
  const accessToken = req.headers.authorization?.split(' ')[1]
 
  if(!accessToken){
        log.debug({}, 'Access token missing')
        res.status(401).json({
            success: false , 
            error:{
            code: "AUTHENTICATION FAILED",
            message: 'Access token is missed',
            status: 401,
          }     
    })
    return;
  }
 
    try {
      const decoded = jwt.verify(accessToken, process.env.ACCESS_KEY as string) as JwtPayload
      req.userId = decoded.Id as string
      return next()
    } catch {
       log.debug({}, 'Access token verification failed')
       res.status(401).json({
            success: false , 
            error:{
            code: "AUTHENTICATION FAILED",
            message: 'Invalid Credential',
            status: 401,
            }
        });
    }
    return;
  }
