const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { evaluate } = require('mathjs');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const KICK_TIMEOUT = 120000; // 2分钟无心跳标记超时

// --- 24点严谨求解器：确保必有解且中间过程无负数 ---
function solveSimplest(nums) {
    const results = [];
    const backtrack = (arr) => {
        if (arr.length === 1) {
            if (Math.abs(arr[0].v - 24) < 0.001) results.push(arr[0].e);
            return;
        }
        for (let i = 0; i < arr.length; i++) {
            for (let j = 0; j < arr.length; j++) {
                if (i === j) continue;
                const a = arr[i], b = arr[j];
                const next = arr.filter((_, idx) => idx !== i && idx !== j);

                // 加法
                backtrack([...next, { v: a.v + b.v, e: `(${a.e}+${b.e})` }]);
                // 乘法
                backtrack([...next, { v: a.v * b.v, e: `(${a.e}*${b.e})` }]);
                // 减法 (核心：约束中间值非负，符合人类口算习惯)
                if (a.v >= b.v) backtrack([...next, { v: a.v - b.v, e: `(${a.e}-${b.e})` }]);
                // 除法 (排除除0)
                if (Math.abs(b.v) > 0.0001) backtrack([...next, { v: a.v / b.v, e: `(${a.e}/${b.e})` }]);
            }
        }
    };

    backtrack(nums.map(n => ({ v: n, e: n.toString() })));
    if (results.length === 0) return null;

    // 简单剥离最外层括号
    const simplify = (expr) => expr.replace(/^\((.*)\)$/, '$1');
    // 排序挑选：括号最少 > 长度最短
    const score = (s) => (s.match(/[()]/g) || []).length * 10 + s.length;
    return results.map(simplify).sort((a, b) => score(a) - score(b))[0];
}

// 预生成赛项题目
function generateSession(goal) {
    const session = [];
    for (let i = 0; i < goal; i++) {
        let cards, sol;
        do {
            cards = Array.from({ length: 4 }, () => Math.floor(Math.random() * 13) + 1);
            sol = solveSimplest(cards);
        } while (!sol);
        session.push({ cards, solution: sol });
    }
    return session;
}

// --- 全局状态 ---
let players = {};
let gameStatus = {
    isStarted: false, isCountingDown: false, countdownValue: 0,
    timer: null, sessionPuzzles: [], totalGoal: 10
};

// 彻底重置函数
function resetRoom(reason) {
    console.log("Global Reset:", reason);
    gameStatus.isStarted = false;
    gameStatus.isCountingDown = false;
    gameStatus.sessionPuzzles = [];
    gameStatus.totalGoal = 10;
    if (gameStatus.timer) clearInterval(gameStatus.timer);

    // 通知并清空玩家
    io.emit('kicked_offline', reason || '比赛已重置');
    players = {};
    io.emit('update_players', players);
}

// 定时检查与空房清理
setInterval(() => {
    const now = Date.now();
    let hasOnline = false;
    for (const uid in players) {
        if (players[uid].socketStatus === 'online') hasOnline = true;
        if (now - players[uid].lastActive > KICK_TIMEOUT) players[uid].socketStatus = 'timeout';
    }
    if (!hasOnline && (gameStatus.isStarted || gameStatus.isCountingDown)) {
        resetRoom('无人在线，赛场已自动重置');
    }
}, 10000);

io.on('connection', (socket) => {
    const getActiveOnline = () => Object.values(players).filter(p => p.socketStatus === 'online');

    // 握手信息
    socket.emit('room_info', { playerCount: getActiveOnline().length, isStarted: gameStatus.isStarted });

    // 1. 加入/重连
    socket.on('join', ({ name, userId, setTotalRounds }) => {
        if (!userId) return;
        // 如果是第一个进入的人且没开赛，设置局数
        if (getActiveOnline().length === 0 && setTotalRounds && !gameStatus.isStarted) {
            gameStatus.totalGoal = Math.min(50, Math.max(1, parseInt(setTotalRounds)));
        }

        if (players[userId]) {
            players[userId].socketId = socket.id;
            players[userId].socketStatus = 'online';
            players[userId].lastActive = Date.now();
        } else {
            players[userId] = {
                userId, name, socketId: socket.id, correctCount: 0, completedRounds: 0, totalTime: 0,
                isFinished: false, isReady: false, lastActive: Date.now(), socketStatus: 'online',
                currentQuestionStartTime: 0, raceStartTime: 0
            };
        }
        io.emit('update_players', players);

        socket.emit('init_sync', {
            isStarted: gameStatus.isStarted, totalGoal: gameStatus.totalGoal,
            currentRound: players[userId].completedRounds, isFinished: players[userId].isFinished,
            currentCards: (gameStatus.isStarted && !players[userId].isFinished)
                ? (gameStatus.sessionPuzzles[players[userId].completedRounds]?.cards || null) : null
        });
    });

    // 2. 心跳
    socket.on('heartbeat', (userId) => {
        if (players[userId]) {
            players[userId].lastActive = Date.now();
            players[userId].socketStatus = 'online';
        }
    });

    // 3. 准备/取消准备逻辑修复 (5秒倒计时)
    socket.on('toggle_ready', (userId) => {
        const p = players[userId];
        if (!p) return;

        // 检查所有玩家是否都已结束比赛
        const onlinePlayers = getActiveOnline();
        const allFinished = onlinePlayers.length > 0 && onlinePlayers.every(pl => pl.isFinished);

        // 如果游戏正在进行中，不允许切换准备状态（除非所有玩家都已结束）
        if (gameStatus.isStarted && !allFinished) return;

        p.isReady = !p.isReady; p.lastActive = Date.now();

        const allReady = onlinePlayers.length >= 2 && onlinePlayers.every(pl => pl.isReady);

        if (allReady) {
            if (!gameStatus.isCountingDown) {
                gameStatus.isCountingDown = true;
                gameStatus.countdownValue = 5; // 优化：5秒倒计时
                io.emit('countdown', gameStatus.countdownValue);
                gameStatus.timer = setInterval(() => {
                    gameStatus.countdownValue--;
                    io.emit('countdown', gameStatus.countdownValue);
                    if (gameStatus.countdownValue <= 0) {
                        clearInterval(gameStatus.timer);
                        startRace();
                    }
                }, 1000);
            }
        } else if (gameStatus.isCountingDown) {
            // 有人取消或掉线，倒计时中断
            clearInterval(gameStatus.timer);
            gameStatus.isCountingDown = false;
            io.emit('countdown', null);
        }
        io.emit('update_players', players);
    });

    function startRace() {
        gameStatus.isStarted = true;
        gameStatus.sessionPuzzles = generateSession(gameStatus.totalGoal);
        const now = Date.now();
        Object.values(players).forEach(p => {
            if (p.socketStatus === 'online') {
                p.raceStartTime = now; p.currentQuestionStartTime = now;
                p.completedRounds = 0; p.correctCount = 0; p.totalTime = 0; p.isFinished = false; p.isReady = false;
                io.to(p.socketId).emit('race_start', {
                    cards: gameStatus.sessionPuzzles[0].cards,
                    round: 1,
                    totalGoal: gameStatus.totalGoal
                });
            }
        });
        io.emit('update_players', players);
    }

    // 4. 提交答案 (增加对象解析安全保护)
    socket.on('submit_answer', (data) => {
        const { userId, expression } = data || {};
        const p = players[userId];
        if (!p || !gameStatus.isStarted || p.isFinished || typeof expression !== 'string') return;

        const now = Date.now();
        const qTime = (now - p.currentQuestionStartTime) / 1000;
        const currentPuzzle = gameStatus.sessionPuzzles[p.completedRounds];
        const cleanExp = expression.replace(/×/g, '*').replace(/÷/g, '/');

        let isCorrect = false;
        try {
            const res = evaluate(cleanExp);
            const nums = (cleanExp.match(/\d+/g) || []).map(Number).sort((a,b)=>a-b);
            const target = [...currentPuzzle.cards].sort((a,b)=>a-b);
            isCorrect = Math.abs(res - 24) < 0.001 && JSON.stringify(nums) === JSON.stringify(target);
        } catch (e) {}

        p.completedRounds++;
        if (isCorrect) {
            p.correctCount++;
            p.totalTime += qTime; // 只有答对才累计时间用于排名
        }
        p.lastActive = now;

        socket.emit('answer_result', {
            isCorrect, msg: isCorrect ? '正确!' : '计算错误',
            solution: isCorrect ? null : currentPuzzle.solution,
            questionTime: qTime.toFixed(1)
        });

        if (p.completedRounds >= gameStatus.totalGoal) {
            p.isFinished = true;
            checkOnlineFinished();
        } else {
            // 发送下一题并更新单题计时起点
            setTimeout(() => {
                if (p.completedRounds < gameStatus.totalGoal) {
                    p.currentQuestionStartTime = Date.now();
                    socket.emit('next_question', { cards: gameStatus.sessionPuzzles[p.completedRounds].cards, round: p.completedRounds + 1 });
                }
            }, 1500);
        }
        io.emit('update_players', players);
    });

    // 5. 弃权逻辑
    socket.on('give_up', (userId) => {
        const p = players[userId];
        if (!p || !gameStatus.isStarted || p.isFinished) return;
        const qTime = (Date.now() - p.currentQuestionStartTime) / 1000;
        const currentPuzzle = gameStatus.sessionPuzzles[p.completedRounds];
        p.completedRounds++; p.lastActive = Date.now(); // 弃权不累计时间到 totalTime

        socket.emit('answer_result', { isCorrect: false, msg: '已弃权', solution: currentPuzzle.solution, questionTime: qTime.toFixed(1) });

        if (p.completedRounds >= gameStatus.totalGoal) {
            p.isFinished = true;
            checkOnlineFinished();
        } else {
            setTimeout(() => {
                if (p.completedRounds < gameStatus.totalGoal) {
                    p.currentQuestionStartTime = Date.now();
                    socket.emit('next_question', { cards: gameStatus.sessionPuzzles[p.completedRounds].cards, round: p.completedRounds + 1 });
                }
            }, 1500);
        }
        io.emit('update_players', players);
    });

    // 全员在线玩家完赛判定
    function checkOnlineFinished() {
        const onlinePlayers = Object.values(players).filter(p => p.socketStatus === 'online');
        if (onlinePlayers.length > 0 && onlinePlayers.every(p => p.isFinished)) {
            io.emit('race_over'); // 广播结算
            gameStatus.isStarted = false; // 允许新赛项
        }
    }

    // 6. 管理功能
    socket.on('admin_get_status', () => {
        socket.emit('admin_status_update', { players, gameStatus });
    });
    socket.on('admin_reset_game', () => resetRoom('管理员全局重置了赛项环境'));
    socket.on('admin_kick_user', (uid) => {
        if (players[uid]) {
            io.to(players[uid].socketId).emit('kicked_offline', '你已被管理员移除');
            delete players[uid]; io.emit('update_players', players);
        }
    });

    // 7. 断开连接处理
    socket.on('disconnect', () => {
        for (const uid in players) {
            if (players[uid].socketId === socket.id) {
                players[uid].socketStatus = 'offline';
                break;
            }
        }
        // 如果断开导致准备人数不足，中止倒计时
        if (gameStatus.isCountingDown) {
            const onlines = getActiveOnline();
            if (onlines.length < 2 || !onlines.every(p => p.isReady)) {
                clearInterval(gameStatus.timer);
                gameStatus.isCountingDown = false;
                io.emit('countdown', null);
            }
        }
        io.emit('update_players', players);
    });
});

server.listen(3000, '0.0.0.0', () => console.log('POINT24 Server v4.0 Active on :3000'));
