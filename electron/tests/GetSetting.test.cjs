const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

const sourcePath = path.join(__dirname, '../appData/ts/share/GetSetting.ts');
const source = ts.transpileModule(fs.readFileSync(sourcePath, 'utf8'), {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true
    }
}).outputText;

function loadSetting(setting) {
    const context = {
        exports: {},
        require: (name) => name === 'fs'
            ? { readFileSync: () => Buffer.from(JSON.stringify(setting)) }
            : require(name),
        process: { env: { NODE_ENV: 'development' }, execPath: process.execPath },
        __dirname: path.dirname(sourcePath),
        URL,
        console
    };
    vm.runInNewContext(source, context, { filename: sourcePath });
    return context.exports.GetSetting.Setting();
}

test('共通 eid を画面・印刷URLへ反映する', () => {
    const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../appData/json/setting.json'), 'utf8'));
    const setting = loadSetting(config);
    for (const key of ['orderUrl', 'checkinUrl', 'printUrlBase', 'checkinPrintUrlBase']) {
        assert.equal(new URL(setting[key]).searchParams.get('eid'), String(config.eid));
        assert.equal(new URL(config[key]).searchParams.has('eid'), false);
    }
    assert.equal(setting.orderName, config.orderName);
    assert.equal(setting.checkinName, config.checkinName);
    assert.equal(setting.deviceName, config.deviceName);
    assert.equal(JSON.stringify(setting.printOptions), JSON.stringify(config.printOptions));
    assert.equal(new URL(setting.printUrlBase + '123').searchParams.get('resultId'), '123');
    assert.equal(new URL(setting.checkinPrintUrlBase + 'ABC').searchParams.get('userCd'), 'ABC');
});

test('URL内の旧 eid と重複 eid を共通値で置き換える', () => {
    const setting = loadSetting({
        eid: '99999',
        orderUrl: 'https://example.test/Pos/UserOrders?eid=1&eid=2&view=all'
    });
    const url = new URL(setting.orderUrl);
    assert.deepEqual(url.searchParams.getAll('eid'), ['99999']);
    assert.equal(url.searchParams.get('view'), 'all');
});

test('印刷用パラメーターを末尾に配置し、他のパラメーターを保持する', () => {
    const setting = loadSetting({
        eid: 99999,
        printUrlBase: 'https://example.test/Pos/PrintOrders?resultId=&format=receipt',
        checkinPrintUrlBase: 'https://example.test/QR/PrintQr?userCd=&format=qr'
    });
    assert.ok(setting.printUrlBase.endsWith('&resultId='));
    assert.ok(setting.checkinPrintUrlBase.endsWith('&userCd='));
    const orderUrl = new URL(setting.printUrlBase + '123');
    const checkinUrl = new URL(setting.checkinPrintUrlBase + 'ABC');
    assert.equal(orderUrl.searchParams.get('eid'), '99999');
    assert.equal(orderUrl.searchParams.get('resultId'), '123');
    assert.equal(orderUrl.searchParams.get('format'), 'receipt');
    assert.equal(checkinUrl.searchParams.get('eid'), '99999');
    assert.equal(checkinUrl.searchParams.get('userCd'), 'ABC');
    assert.equal(checkinUrl.searchParams.get('format'), 'qr');
});

test('クエリのない印刷URLにも必要なパラメーターを生成する', () => {
    const setting = loadSetting({
        eid: 99999,
        printUrlBase: 'https://example.test/Pos/PrintOrders',
        checkinPrintUrlBase: 'https://example.test/QR/PrintQr'
    });
    assert.equal(setting.printUrlBase, 'https://example.test/Pos/PrintOrders?eid=99999&resultId=');
    assert.equal(setting.checkinPrintUrlBase, 'https://example.test/QR/PrintQr?eid=99999&userCd=');
});

test('未設定のURLを生成せず、空のURL設定も保持する', () => {
    const setting = loadSetting({ eid: 99999, orderUrl: '' });
    assert.equal(setting.orderUrl, '');
    assert.equal(setting.checkinUrl, undefined);
    assert.equal(setting.printUrlBase, undefined);
    assert.equal(setting.checkinPrintUrlBase, undefined);
});

test('共通 eid のない旧設定を変更しない', () => {
    const config = {
        orderUrl: 'https://example.test/Pos/UserOrders?eid=60473',
        printUrlBase: 'https://example.test/Pos/PrintOrders?eid=60473&resultId='
    };
    assert.equal(JSON.stringify(loadSetting(config)), JSON.stringify(config));
    for (const eid of [null, '']) {
        const emptyConfig = { ...config, eid };
        assert.equal(JSON.stringify(loadSetting(emptyConfig)), JSON.stringify(emptyConfig));
    }
});
