import type { NextFunction, Request, Response } from 'express'

type ManejadorAsync = (req: Request, res: Response, next: NextFunction) => Promise<unknown>

export function envolverAsync(manejador: ManejadorAsync) {
  return (req: Request, res: Response, next: NextFunction) => {
    manejador(req, res, next).catch(next)
  }
}
