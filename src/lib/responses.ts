import type { Response } from "express"

export const sendSuccessResponse = (res: Response, data: object, status?: number) => {
    res.status(status ?? 200).json({
        "success": true,
        "data": data,
        "error": null
    });
}

export const sendErrorResponse = (res: Response, error_code: string, status?: number) => {
    res.status(status ?? 500).json({
        "success": false,
        "data": null,
        "error": error_code
    })
}