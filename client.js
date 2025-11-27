const dgram = require('dgram');
const readline = require('readline');


const SERVER_IP = '0.0.0.0';
const SERVER_PORT = 10000;
const CLIENT_PORT = 0;
const MAX_MSG_LENGTH = 2048;

let nickname = '';
let gameActive = false;
let awaitingResponse = false; 
let lastQuestionReceived = ''; 

const socket = dgram.createSocket('udp4');
const serverAddress = { address: SERVER_IP, port: SERVER_PORT };
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false 
});


function sendMessage(msg) {
    const message = Buffer.from(msg);
    socket.send(message, serverAddress.port, serverAddress.address, (err) => {
        if (err) {
            console.error(`Erro ao enviar mensagem: ${err}`);
        }
    });
}


socket.on('message', (msgBuffer, rinfo) => {
    const msg = msgBuffer.toString('utf8', 0, rinfo.size).trim();
    processServerMessage(msg);
});

socket.on('listening', () => {
    const address = socket.address();
    console.log(`Cliente UDP escutando em ${address.address}:${address.port}`);
    startClient();
});

socket.on('error', (err) => {
    console.error(`Erro no socket: ${err.stack}`);
    socket.close();
});

socket.bind(CLIENT_PORT);




function processServerMessage(msg) {

    if (msg.startsWith("BEM-VINDO!")) {
        console.log(`\n${msg}`);

    } else if (msg.startsWith("JOGO_INICIADO")) {
        console.log("\n O JOGO VAI COMEÇAR! Aguardando a primeira pergunta...");
        gameActive = true;

    } else if (msg.startsWith("PERGUNTA:") && gameActive) {
        lastQuestionReceived = msg.replace("PERGUNTA:", "");
        const [questionText, options] = lastQuestionReceived.split('\n');

        console.log("\n========================================");
        console.log(" RODADA! ");
        console.log(`Pergunta: ${questionText}`);
        console.log(`Opções: ${options}`);
        console.log("========================================");
        awaitingResponse = true;
        promptForAnswer();

    } else if (msg.startsWith("PLACAR:")) {
        console.log("\n--- RESULTADO DA RODADA ---");
        console.log(msg.replace("PLACAR:", "Placar Atual: "));
        console.log("---------------------------");
        awaitingResponse = false;
        
    } else if (msg.startsWith("VOCE ERROU!")) {
        console.log(`\n[AVISO] ${msg}`);
        
    } else if (msg.startsWith("O ADVERSARIO ERROU! Sua vez de tentar")) {
         if (!awaitingResponse) {
            console.log("\n*** OPORTUNIDADE! O oponente errou. Responda agora para ganhar 3 pontos! ***");
            awaitingResponse = true; 
            promptForAnswer();
        }
    } else if (msg.startsWith("FIM DE JOGO!")) {
        console.log(`\n🎉🏆 ${msg}`);
        gameActive = false;
        awaitingResponse = false;
        rl.close();
        socket.close();
    }
}


function promptForAnswer() {
    if (awaitingResponse) {
        rl.removeAllListeners('line'); 
        
        rl.once('line', (answer) => {
            const answerChar = answer.trim().toUpperCase().charAt(0);
            
            if (['A', 'B', 'C', 'D'].includes(answerChar)) {
                sendMessage(`RESPOSTA:${answerChar}`);
                console.log(`Resposta enviada: ${answerChar}. Aguardando resultado...`);
                awaitingResponse = false;
            } else {
                console.log("Resposta inválida. Tente A, B, C ou D.");
                promptForAnswer(); 
            }
        });
        rl.setPrompt('Sua resposta (A, B, C...): ');
        rl.prompt(true); 
    }
}


function startClient() {
    rl.question('Digite seu NickName: ', (name) => {
        nickname = name.trim();
        if (!nickname) {
            console.log("Nickname não pode ser vazio.");
            rl.close();
            socket.close();
            return;
        }
        sendMessage(`LOGIN:${nickname}`);
        console.log(`Login enviado: ${nickname}. Aguardando oponente...`);
        rl.on('close', () => {
            console.log('\nDesconectado do servidor.');
            process.exit(0);
        });
    });
}