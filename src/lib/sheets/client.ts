import { google, type sheets_v4 } from 'googleapis'

export function getGoogleSheetsClient(): sheets_v4.Sheets {
  const credentialsBase64 = process.env.GCP_SERVICE_ACC
  if (!credentialsBase64) {
    throw new Error('Missing GCP_SERVICE_ACC env var')
  }

  let credentials: Record<string, unknown>
  try {
    credentials = JSON.parse(
      Buffer.from(credentialsBase64, 'base64').toString('utf-8')
    )
  } catch {
    throw new Error('Invalid GCP_SERVICE_ACC: malformed JSON')
  }

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })

  return google.sheets({ version: 'v4', auth })
}

export async function fetchSheetData(
  sheetsClient: sheets_v4.Sheets,
  spreadsheetId: string,
  sheetName: string
): Promise<string[][]> {
  const response = await sheetsClient.spreadsheets.values.get({
    spreadsheetId,
    range: sheetName,
  })

  return (response.data.values as string[][]) || []
}
