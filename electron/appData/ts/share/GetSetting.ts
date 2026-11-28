import path from 'path';
import fs from 'fs';

export class GetSetting {
    static Setting = () => {
        const isDev = process.env.NODE_ENV === 'development' || process.defaultApp;
        const prodPath = path.join(path.dirname(process.execPath), 'config', '/setting.json');
        const devPath = path.join(__dirname, 'appData/json/setting.json');
        const settingPath = isDev ? devPath : prodPath;
        try {
            const bufferData = fs.readFileSync(settingPath);
            const setting = JSON.parse(bufferData.toString());
            if (setting.eid !== undefined && setting.eid !== null && setting.eid !== '') {
                const urlSettings = {
                    orderUrl: undefined,
                    checkinUrl: undefined,
                    printUrlBase: 'resultId',
                    checkinPrintUrlBase: 'userCd'
                };
                for (const [key, idParameter] of Object.entries(urlSettings)) {
                    if (!setting[key]) {
                        continue;
                    }
                    const url = new URL(setting[key]);
                    url.searchParams.set('eid', String(setting.eid));
                    if (idParameter) {
                        // 印刷時にIDを連結できるよう、対象パラメーターを末尾に配置する。
                        url.searchParams.delete(idParameter);
                        url.searchParams.append(idParameter, '');
                    }
                    setting[key] = url.toString();
                }
            }
            return setting;
        } catch (error) {
            console.error(`Failed to read setting file at: ${settingPath}`, error);
            // ファイルが存在しない/読み取りエラーの場合のデフォルト設定を返す
            return { /* default settings */ };
        }
    }
}