// Cluster
const cluster = 'swiftfox.info';


// Global config
let token = '';
let successCount = 0;
let countNull = 0;
let running = false;

// Get token
async function getAuthToken() {
    const loginUrl = `https://bff.${cluster}/api/v1/auth/login`;
    
    const credentials = {
        email: "dokchampa@email.com",
        password: "77415131"
    };

    try {
        const response = await fetch(loginUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(credentials)
        });

        if (!response.ok) throw new Error("Login failed");

        const data = await response.json();
        
        // Usually, the token is in a field called 'token' or 'access_token'
        token = data.access_token;
        console.log(`🚀 Starting ${cluster} Automation System ...`);

    } catch (error) {
        console.log(error);
    }
}

// Danger Words
const forbiddenWords = [
    'ส.ต.ต.', 'ส.ต.ท.', 'ส.ต.อ.', 'จ.ส.ต.', 'ด.ต.', 'ร.ต.ต.', 'ร.ต.ท.', 'ร.ต.อ.', 'พ.ต.ต.',
    'พ.ต.ท.', 'พ.ต.อ.', 'พล.ต.ต.', 'พล.ต.ท.', 'พล.ต.อ.', 'Police', 'Acting', 'ส.ต.', 'จ.ต.',
    'ส.ท.', 'จ.ท.', 'ส.อ.', 'จ.อ.', 'จ.ส.ต.', 'พ.จ.ต.', 'พ.อ.ต.', 'จ.ส.ท.', 'พ.จ.ท.', 'พ.อ.ท.',
    'จ.ส.อ.', 'พ.จ.อ.', 'พ.อ.อ.', 'ร.ต.', 'ร.ท.', 'ร.อ.', 'พ.ต.', 'น.ต.', 'พ.ท.', 'น.ท.', 'พ.อ.',
    'น.อ.', 'พล.ต', 'พล.ร.ต.', 'พล.อ.ต.', 'พล.โท.', 'พล.ร.โท.', 'พล.อ.โท.', 'พล.อ.', 'พล.ร.อ.',
    'พล.อ.อ.', 'บจก', 'หจก', 'บริษัท', 'ห้างหุ้นส่วนจำกัด', 'จำกัด', 'ร้าน', 'พาณิชย์', 'ว่าที่', 'ตำรวจ'
];

// Check for thai name
function containsThai(text) {
    return /[ก-๙]/.test(text);
}

// Translate
async function getEnglishFromThai(thaiName) {
    try {
        const response = await fetch(`http://127.0.0.1:8000/romanize?text=${encodeURIComponent(thaiName)}`);
        const data = await response.json();
        return data.english;
    } catch (err) {
        return thaiName; 
    }
}

// Set Today
const now = new Date();

// Set to 00:00:00.000 for the start of the day
const startOfDay = new Date(now);
startOfDay.setHours(0, 0, 0, 0);

// Set to 23:59:59.999 for the end of the day
const endOfDay = new Date(now);
endOfDay.setHours(23, 59, 59, 999);

// Convert to ISO strings for your API call
const dateFrom = startOfDay.toISOString();
const dateTo = endOfDay.toISOString();

async function getBankTransactions() {
    const url = `https://bff.${cluster}/api/v1/bank-tx-in?skip=0&take=25&status=not_matched,error&dateFrom=${dateFrom}&dateTo=${dateTo}`;
    try {
        if(token.length === 0){
            await getAuthToken();
        }
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            if(response.status === 401){
                await getAuthToken();
            }
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        
        // Map the data to a variable
        const transactions = result.data;

        // "Call" or use the data
        processBankData(transactions.filter(tx => tx.note === ''));
    } catch (error) {
        console.log(error);
    }
}

// Function to handle the variable once it's mapped
function processBankData(txArray) {
    
    // Example: Accessing the first payer
    if (txArray.length > 0) {
        countNull = 0;
        const bank = txArray.map(async (tx) => {

            // Find Danger Words
            const hasForbiddenWord = forbiddenWords.some(word => 
                tx.tx_desc1.includes(word)
            );

            // Kick Out If Has Danger Words
            if (hasForbiddenWord) {
                return false;
            }

            // /x/ -> looks for the letter x
            // (\d{4}) -> captures exactly 4 digits and bank code
            const regex = /(KTB|KBANK|BBL|GSB|SCB|BAY|KKP|TTB|UOBT|BAAC).*?x(\d{4})\s*(.*)/i;
            const bankMatch = tx.tx_desc1.match(regex);

            const id = tx.uuid;
            const bank = bankMatch ? bankMatch[1] : 'Unknown';
            const bankNo = bankMatch ? bankMatch[2] : 'N/A';
            let fullName = tx.tx_payer_name;
            const oriName = tx.tx_payer_name;
            const amount = tx.tx_amount;
            const wayIn = tx.account_name;
            const thainame = containsThai(fullName);

            if(thainame){
                fullName = await getEnglishFromThai(fullName || '');
            }
            getReqTransactions(id, bank, bankNo, fullName, oriName, amount, wayIn);
        });
    }else{
        countNull++;
    }
}

async function getReqTransactions(bankUuid, bank, bankNo, bankName, bankOriName, bankAmount, bankIn) {
    const url = `https://bff.${cluster}/api/v1/tx?skip=0&take=25&search=${bankAmount}&transaction_status=initial,expired&dateFrom=${dateFrom}&dateTo=${dateTo}&type=deposit`;
    try {
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();
        
        // Map the data to a variable
        const reqTransactions = result.data;

        // "Call" or use the data
        processReqData(reqTransactions, bankUuid, bankName, bankOriName, bankNo, bank, bankIn, bankAmount);

    } catch (error) {

    }
}

function processReqData(reqData,bankUuid, bankName, bankOriName, bankNo, bank, bankIn, bankAmount) {
    reqData.map(async (tx) => {
        let fullName = tx.customer_account.bank_account_name;
        const reqName = tx.customer_account.bank_account_name;
        const thainame = containsThai(fullName);
        const reqNo = tx.customer_account.bank_account_number.slice(-4);
        const reqBank = tx.customer_account.bank.code;
        const reqIn = tx.banktx_channel_in.bank_account_name;
        const reqAmount = tx.amount;

        if(thainame){
            fullName = await getEnglishFromThai(fullName || '');
        }
        try{
            const score = getSimilarity(fullName, bankName)
            const percentage = Math.floor(score*100);

            if(score >= 0.45 && reqNo === bankNo && reqBank === bank && reqIn === bankIn && reqAmount === bankAmount){
                await postTransactionMatch(bankUuid, tx.uuid, bankOriName, reqName, reqAmount, percentage)
            }
        }catch(err){

        }
    });

}

function getSimilarity(str1, str2) {
    const s1 = str1.toUpperCase().trim();
    const s2 = str2.toUpperCase().trim();

    if (s1 === s2) return 1.0; // Perfect match

    const track = Array(s2.length + 1).fill(null).map(() => Array(s1.length + 1).fill(null));
    for (let i = 0; i <= s1.length; i += 1) track[0][i] = i;
    for (let j = 0; j <= s2.length; j += 1) track[j][0] = j;
    for (let j = 1; j <= s2.length; j += 1) {
        for (let i = 1; i <= s1.length; i += 1) {
            const indicator = s1[i - 1] === s2[j - 1] ? 0 : 1;
            track[j][i] = Math.min(
                track[j][i - 1] + 1,
                track[j - 1][i] + 1,
                track[j - 1][i - 1] + indicator
            );
        }
    }
    const distance = track[s2.length][s1.length];
    return (Math.max(s1.length, s2.length) - distance) / Math.max(s1.length, s2.length);
}

async function postTransactionMatch(bankUuid, transactionUuid, bankOriName, reqName, reqAmount, percentage) {
    const url = `https://bff.${cluster}/api/v1/tx/manual-success`;

    const bodyData = {
        "banktxin_uuid": bankUuid,
        "transacton_uuid": transactionUuid
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bodyData)
        });

        if (!response.ok) {
            const errorBody = await response.text();
            throw new Error(`POST failed: ${response.status} - ${errorBody}`);
        }

        const result = await response.json();
        successCount++;
        console.log('______________________________________________');
        console.log(`✅ Successfuly Match ${percentage}%🟢: ${new Date().toLocaleTimeString()}`);
        console.log(`Request UUID: ${transactionUuid}`);
        console.log(`Bank In UUID: ${bankUuid}`);
        console.log(`Bank In FullName: ${bankOriName}`);
        console.log(`Request FullName: ${reqName}`);
        console.log(`Req Amount: ${reqAmount}`);
        console.log(`📊 Summary: ${successCount}`);
    } catch (error) {
        
    }
}

// Execute the call
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function startHighSpeedMonitor() {
    running = true;
    while (true) {
        const startTime = Date.now();
        try {
            // 1. Run matching logic
            await getBankTransactions(); 
        } catch (err) {

        }

        const workTime = Date.now() - startTime;
        
        // 2. Dynamic Pause
        let smartTime = 1400;
        if(countNull >= 10){
            smartTime = 5500;
        }else{
            smartTime = 1400;
        }
        const delay = Math.max(0, smartTime - workTime);
        
        await sleep(delay);
    }
}

let isMA = false;

setInterval(() => {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();

  // Convert current time to total minutes for easy comparison
  const currentTimeInMinutes = hours * 60 + minutes;
  
  const startLimit = (1 * 60) + 25; // 01:25 = 85 mins
  const endLimit = (23 * 60) + 5;   // 23:05 = 1385 mins

  if (currentTimeInMinutes >= startLimit && currentTimeInMinutes <= endLimit) {
    isMA = false;
    if(running === false){
        startHighSpeedMonitor();
    }
  } else {
    if(isMA !== true){
        console.log("Outside of active hours. Skipping...");
    }
    isMA = true;
  }
}, 10000); // Runs check every 10 seconds