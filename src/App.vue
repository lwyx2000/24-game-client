<template>
  <n-config-provider>
    <div class="main-container">

      <!-- === 顶部导航栏 === -->
      <n-card size="small" class="nav-bar">
        <n-space justify="space-between" align="center">
          <n-text strong style="font-size: 18px; display: flex; align-items: center;">
            <span style="font-size: 26px; margin-right: 8px;">♠️</span>
            <span class="game-title">24点竞技场</span>
          </n-text>

          <n-space align="center">
            <!-- 回合信息 -->
            <n-tag round :type="currentRound > maxRounds ? 'error' : 'info'" bordered>
              {{ currentRound > maxRounds ? '比赛结束' : `第 ${currentRound} / ${maxRounds} 局` }}
            </n-tag>

            <n-divider vertical />

            <!-- 模式切换 -->
            <n-switch v-model:value="isOfflineMode" :loading="connectionStatus === 'connecting'">
              <template #checked>单机练习</template>
              <template #unchecked>多人联机</template>
            </n-switch>

            <!-- 联机状态 & 地址显示 -->
            <transition name="fade" mode="out-in">
              <n-space align="center" size="small" v-if="!isOfflineMode">
                <n-tag round :type="statusColor" :bordered="false">
                  <template #icon>
                    <n-spin v-if="connectionStatus === 'connecting'" size="small" />
                    <span v-else>●</span>
                  </template>
                  {{ statusText }}
                </n-tag>
                <!-- 显示主机地址 -->
                <n-text depth="3" style="font-size: 12px; font-family: monospace;">
                  {{ serverUrl }}
                </n-text>
              </n-space>
            </transition>
          </n-space>
        </n-space>
      </n-card>

      <!-- === 登录弹窗 (联机模式) === -->
      <n-modal v-model:show="showLogin" :mask-closable="false" v-if="!isOfflineMode">
        <n-card style="width: 400px" title="加入房间" :bordered="false" size="huge">
          <n-space vertical size="large">
            <n-input v-model:value="playerName" placeholder="请输入你的昵称" size="large" @keydown.enter="joinGame"
              autofocus />
            <n-button type="primary" block size="large" @click="joinGame" :disabled="!playerName">
              🚀 进入游戏
            </n-button>
          </n-space>
        </n-card>
      </n-modal>

      <!-- === 主内容区 === -->
      <n-space vertical size="large">

        <!-- === 第一部分：游戏主控区 === -->
        <n-card class="game-board" :bordered="false" content-style="padding: 0;">
          <!-- 头部状态 -->
          <div class="game-header">
            <n-text depth="3" v-if="!isPlaying">
              {{ currentRound > maxRounds ? '🎉 比赛结束，查看战绩' : '准备开始下一局' }}
            </n-text>
            <n-tag type="success" size="large" round v-else>
              ⏱️ 耗时: {{ timerValue }}s
            </n-tag>
          </div>

          <!-- 1. 纸牌区 (放大) -->
          <div class="table-area">
            <div class="cards-container" v-if="currentCards.length > 0">
              <div v-for="(num, index) in currentCards" :key="index" class="poker-card clickable"
                @click="appendCard(num)">
                <div class="card-corner top">{{ displayCard(num) }}</div>
                <div class="card-center" :style="{ color: isRed(index) ? '#d63031' : '#2d3436' }">
                  {{ displaySuit(index) }}
                </div>
                <div class="card-corner bottom">{{ displayCard(num) }}</div>
              </div>
            </div>

            <n-empty v-else description="挑战开始" style="padding: 60px 0;">
              <template #extra>
                <n-button type="primary" size="large" @click="startRound" :disabled="currentRound > maxRounds">
                  {{ currentRound === 1 ? '开始游戏' : '下一局' }}
                </n-button>
                <n-button v-if="currentRound > maxRounds" @click="resetGame" type="warning" style="margin-left: 10px;">
                  重新开始
                </n-button>
              </template>
            </n-empty>
          </div>

          <!-- 2. 控制区 -->
          <div class="control-area">

            <!-- 输入框 (变窄) -->
            <div class="input-wrapper">
              <n-input v-model:value="inputExpression" placeholder="点击卡片或按键" :disabled="hasSubmitted || !isPlaying"
                size="large" class="large-text-input" @keydown.enter="submitAnswer" readonly>
                <template #prefix><span style="color: #ccc; font-weight: normal;">24 =</span></template>
              </n-input>
            </div>

            <!-- 虚拟键盘 (美化：圆形按钮) -->
            <div class="keypad-area" v-if="isPlaying">
              <n-grid :x-gap="12" :y-gap="12" :cols="4">
                <!-- 第一行：运算符 -->
                <n-gi><n-button circle color="#6366f1" size="large" @click="appendOp('+')"
                    class="op-btn">＋</n-button></n-gi>
                <n-gi><n-button circle color="#6366f1" size="large" @click="appendOp('-')"
                    class="op-btn">－</n-button></n-gi>
                <n-gi><n-button circle color="#6366f1" size="large" @click="appendOp('*')"
                    class="op-btn">×</n-button></n-gi>
                <n-gi><n-button circle color="#6366f1" size="large" @click="appendOp('/')"
                    class="op-btn">÷</n-button></n-gi>

                <!-- 第二行：括号与功能 -->
                <n-gi><n-button circle strong secondary size="large" @click="appendOp('(')"
                    class="op-btn">(</n-button></n-gi>
                <n-gi><n-button circle strong secondary size="large" @click="appendOp(')')"
                    class="op-btn">)</n-button></n-gi>
                <n-gi><n-button circle type="warning" ghost size="large" @click="backspace"
                    class="op-btn">⌫</n-button></n-gi>
                <n-gi><n-button circle type="error" ghost size="large" @click="inputExpression = ''"
                    class="op-btn">C</n-button></n-gi>
              </n-grid>
            </div>

            <!-- 底部按钮操作栏 -->
            <div class="btn-toolbar">
              <n-space>
                <n-button v-if="isOfflineMode" quaternary type="warning" @click="getHint"
                  :disabled="!isPlaying || hasSubmitted">
                  💡 提示
                </n-button>
                <n-popconfirm @positive-click="giveUp" positive-text="确认弃权">
                  <template #trigger>
                    <n-button quaternary type="error" :disabled="!isPlaying || hasSubmitted">🏳️ 弃权</n-button>
                  </template>
                  本局将不得分，确定吗？
                </n-popconfirm>
              </n-space>

              <n-space>
                <n-button type="primary" size="large" @click="submitAnswer" :disabled="!isPlaying || hasSubmitted"
                  style="padding: 0 30px;">
                  提交
                </n-button>
                <n-button v-if="isPlaying" dashed @click="startRound">跳过</n-button>
                <n-button v-else-if="currentRound <= maxRounds && currentCards.length > 0" type="info"
                  @click="startRound">
                  下一局
                </n-button>
              </n-space>
            </div>

            <!-- 结果提示 -->
            <n-collapse-transition :show="!!resultMessage || !!hintText">
              <div class="feedback-box">
                <n-alert v-if="resultMessage" :type="resultType" show-icon class="result-alert">
                  {{ resultMessage }}
                </n-alert>
                <n-alert v-if="hintText" type="info" title="参考答案" style="margin-top: 10px;">
                  {{ hintText }}
                </n-alert>
              </div>
            </n-collapse-transition>
          </div>

          <!-- 历史记录 -->
          <n-divider style="margin: 0" />
          <n-collapse :default-expanded-names="['1']">
            <n-collapse-item title="📜 本局战绩记录" name="1" style="padding: 0 20px 20px 20px;">
              <n-data-table :columns="historyColumns" :data="historyData" :pagination="false" size="small"
                max-height="150" />
            </n-collapse-item>
          </n-collapse>
        </n-card>

        <!-- === 第二部分：信息区 (仅联机模式显示，左：玩家，右：排名) === -->
        <n-grid :cols="1" :x-gap="16" :y-gap="16" item-responsive responsive="screen" v-if="!isOfflineMode">

          <!-- 左侧：在线玩家 -->
          <n-gi span="1 m:1">
            <n-card class="side-panel" size="small">
              <template #header>
                <n-space align="center" justify="space-between">
                  <span>👥 在线玩家</span>
                  <n-tag type="success" size="tiny" round>{{ onlineUsersList.length }}人</n-tag>
                </n-space>
              </template>

              <n-scrollbar style="max-height: 400px">
                <n-list hoverable clickable>
                  <n-list-item v-for="player in onlineUsersList" :key="player.id">
                    <n-thing>
                      <template #avatar>
                        <n-avatar round size="small"
                          :style="{ backgroundColor: stringToColor(player.name), color: '#333' }">
                          {{ player.name.substr(0, 1).toUpperCase() }}
                        </n-avatar>
                      </template>

                      <template #header>
                        <n-text strong>{{ player.name }}</n-text>
                        <n-tag v-if="player.id === socket?.id" size="tiny" type="primary"
                          style="margin-left: 5px">我</n-tag>
                      </template>

                      <template #description>
                        <n-space size="small" align="center" style="margin-top: 2px;">
                          <n-badge dot :type="player.status === 'playing' ? 'success' : 'default'" />
                          <n-text depth="3" style="font-size: 12px;">
                            {{ player.status === 'playing' ? '计算中...' : '等待中' }}
                          </n-text>
                        </n-space>
                      </template>
                    </n-thing>
                  </n-list-item>

                  <div v-if="onlineUsersList.length === 0" class="empty-state">
                    <n-text depth="3">等待连接...</n-text>
                  </div>
                </n-list>
              </n-scrollbar>
            </n-card>
          </n-gi>

          <!-- 右侧：排行榜 -->
          <n-gi span="1 m:1">
            <n-card class="side-panel" size="small">
              <template #header>🏆 实时排行榜</template>
              <n-scrollbar style="max-height: 400px">
                <n-list>
                  <n-list-item v-for="(player, index) in sortedPlayers" :key="player.id">
                    <div class="rank-item">
                      <div class="rank-num" :class="`rank-${index + 1}`">{{ index + 1 }}</div>
                      <div class="rank-info">
                        <div class="rank-name">{{ player.name }}</div>
                        <div class="rank-score">{{ player.score }} 分</div>
                      </div>
                    </div>
                  </n-list-item>
                  <n-empty v-if="sortedPlayers.length === 0" description="暂无排名" />
                </n-list>
              </n-scrollbar>
            </n-card>
          </n-gi>

        </n-grid>

      </n-space>
    </div>
  </n-config-provider>
</template>

<script setup>
import { ref, computed, onMounted, watch, h } from 'vue';
import { io } from 'socket.io-client';
import {
  NConfigProvider, NButton, NCard, NInput, NSpace, NModal, NGrid, NGi,
  NList, NListItem, NThing, NAvatar, NTag, NDivider, NEmpty, NAlert, NSwitch,
  NPopconfirm, NCollapseTransition, NText, NScrollbar, NDataTable, NSpin, NBadge,
  NCollapse, NCollapseItem
} from 'naive-ui';
import { generateCards, solve24, validateAnswer } from './utils/gameLogic';

// --- 配置变量 ---
const serverUrl = 'http://192.168.3.25:3000'; // 主机地址配置

// --- 状态变量 ---
const isOfflineMode = ref(true);
const socket = ref(null);
const connectionStatus = ref('disconnected');

const maxRounds = 10;
const currentRound = ref(1);

const currentCards = ref([]);
const isPlaying = ref(false);
const inputExpression = ref('');
const hasSubmitted = ref(false);
const resultMessage = ref('');
const resultType = ref('info');
const hintText = ref('');
const startTime = ref(0);
const timerValue = ref(0);
let timerInterval = null;

const showLogin = ref(true);
const playerName = ref('');
const players = ref({});
const historyData = ref([]);

// --- 辅助计算 ---
const statusText = computed(() => {
  switch (connectionStatus.value) {
    case 'connected': return '已连接';
    case 'connecting': return '连接中...';
    case 'error': return '连接失败';
    default: return '离线';
  }
});

const statusColor = computed(() => {
  switch (connectionStatus.value) {
    case 'connected': return 'success';
    case 'connecting': return 'warning';
    case 'error': return 'error';
    default: return 'default';
  }
});

// --- UI 辅助函数 ---
const suits = ['♠', '♥', '♣', '♦'];
const displayCard = (num) => {
  const map = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  return map[num] || num;
};
const displaySuit = (idx) => suits[idx % 4];
const isRed = (idx) => idx % 4 === 1 || idx % 4 === 3;
const stringToColor = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return `hsl(${hash % 360}, 60%, 80%)`;
};

// --- 计算属性 ---

const sortedPlayers = computed(() => {
  if (!isOfflineMode.value) {
    return Object.values(players.value).sort((a, b) => b.score - a.score);
  }
  return []; // 单机不显示
});

// 左侧用户列表
const onlineUsersList = computed(() => {
  if (!isOfflineMode.value) {
    return Object.values(players.value);
  }
  return []; // 单机不显示
});

const historyColumns = [
  { title: '#', key: 'round', width: 40, align: 'center' },
  {
    title: '题目',
    key: 'cards',
    render(row) {
      return row.cards.map(displayCard).join(' ');
    }
  },
  { title: '答案', key: 'expression', ellipsis: true },
  { title: '耗时', key: 'time', width: 70 },
  {
    title: '结果',
    key: 'result',
    width: 70,
    render(row) {
      return h(
        NTag,
        { type: row.isCorrect ? 'success' : 'error', size: 'small', bordered: false },
        { default: () => row.isCorrect ? '得分' : '失败' }
      );
    }
  }
];

// --- 游戏逻辑 ---

const startTimer = () => {
  startTime.value = Date.now();
  timerValue.value = 0;
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timerValue.value = ((Date.now() - startTime.value) / 1000).toFixed(1);
  }, 100);
};
const stopTimer = () => clearInterval(timerInterval);

const resetGame = () => {
  currentRound.value = 1;
  historyData.value = [];
  currentCards.value = [];
  isPlaying.value = false;
  startRound();
};

const startRound = () => {
  if (currentRound.value > maxRounds) return;

  hasSubmitted.value = false;
  inputExpression.value = '';
  resultMessage.value = '';
  hintText.value = '';

  if (isOfflineMode.value) {
    currentCards.value = generateCards();
    isPlaying.value = true;
    startTimer();
  } else {
    socket.value.emit('start_round');
  }
};

const appendCard = (num) => {
  if (!isPlaying.value || hasSubmitted.value) return;
  inputExpression.value += num;
};
const appendOp = (op) => {
  if (!isPlaying.value || hasSubmitted.value) return;
  inputExpression.value += op;
};
const backspace = () => {
  if (!isPlaying.value || hasSubmitted.value) return;
  inputExpression.value = inputExpression.value.slice(0, -1);
};

const submitAnswer = () => {
  if (!inputExpression.value || !isPlaying.value) return;
  stopTimer();
  hasSubmitted.value = true;
  let isCorrect = false;
  const finalTime = timerValue.value;

  if (isOfflineMode.value) {
    isCorrect = validateAnswer(inputExpression.value, currentCards.value);
    if (isCorrect) {
      resultMessage.value = `正确！耗时 ${finalTime}秒`;
      resultType.value = 'success';
    } else {
      resultMessage.value = '答案错误';
      resultType.value = 'error';
    }
    isPlaying.value = false;
    recordHistory(currentRound.value, currentCards.value, inputExpression.value, finalTime, isCorrect);
    currentRound.value++;
  } else {
    socket.value.emit('submit_answer', inputExpression.value);
  }
};

const recordHistory = (round, cards, exp, time, correct) => {
  historyData.value.unshift({
    key: round,
    round: round,
    cards: [...cards],
    expression: exp,
    time: time + 's',
    isCorrect: correct,
    result: correct
  });
};

const getHint = () => {
  if (!isOfflineMode.value) return;
  hintText.value = solve24([...currentCards.value]);
};

const giveUp = () => {
  stopTimer();
  hasSubmitted.value = true;
  resultMessage.value = '已弃权';
  resultType.value = 'warning';
  isPlaying.value = false;
  recordHistory(currentRound.value, currentCards.value, "弃权", timerValue.value, false);

  if (isOfflineMode.value) {
    currentRound.value++;
  } else {
    socket.value.emit('give_up');
  }
};

const joinGame = () => {
  if (!playerName.value) return;
  socket.value.emit('join', playerName.value);
  showLogin.value = false;
};

// --- Socket 逻辑 ---
onMounted(() => {
  socket.value = io(serverUrl, { autoConnect: false });

  socket.value.on('connect', () => {
    connectionStatus.value = 'connected';
  });

  socket.value.on('connect_error', () => {
    connectionStatus.value = 'error';
  });

  socket.value.on('disconnect', () => {
    connectionStatus.value = 'disconnected';
  });

  socket.value.on('update_players', (data) => {
    players.value = data;
  });

  socket.value.on('new_round', (data) => {
    if (data.cards) {
      currentCards.value = data.cards;
      if (data.round) currentRound.value = data.round;
    } else {
      currentCards.value = data;
    }
    isPlaying.value = true;
    hasSubmitted.value = false;
    inputExpression.value = '';
    resultMessage.value = '';
    hintText.value = '';
    startTimer();
  });

  socket.value.on('answer_result', ({ isCorrect, msg, timeUsed }) => {
    resultMessage.value = msg;
    resultType.value = isCorrect ? 'success' : 'error';
    if (isCorrect) stopTimer();
    recordHistory(currentRound.value, currentCards.value, inputExpression.value, timerValue.value, isCorrect);
  });

  socket.value.on('round_over', () => {
    isPlaying.value = false;
    stopTimer();
  });
});

watch(isOfflineMode, (newVal) => {
  if (!newVal) {
    connectionStatus.value = 'connecting';
    socket.value.connect();
    showLogin.value = true;
    historyData.value = [];
    currentRound.value = 1;
  } else {
    socket.value.disconnect();
    connectionStatus.value = 'disconnected';
    currentCards.value = [];
    isPlaying.value = false;
    historyData.value = [];
    currentRound.value = 1;
  }
});
</script>

<style scoped>
.main-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 15px;
  background-color: #f5f7fa;
  min-height: 100vh;
}

.nav-bar {
  border-radius: 8px;
  margin-bottom: 20px;
}

.game-title {
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: #333;
}

/* === 游戏板样式 === */
.game-board {
  background: white;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  padding-bottom: 20px;
}

.game-header {
  padding: 15px;
  text-align: center;
  background: #fff;
}

/* === 1. 扑克牌放大优化 === */
.table-area {
  background: radial-gradient(circle at center, #f3f4f6 0%, #e5e7eb 100%);
  min-height: 280px;
  /* 增加高度以容纳大卡片 */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px;
  border-bottom: 1px solid #eee;
}

.cards-container {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  justify-content: center;
}

.poker-card {
  width: 100px;
  /* 宽度增加 */
  height: 140px;
  /* 高度增加 */
  background: white;
  border-radius: 10px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 8px;
  font-weight: bold;
  font-family: 'Courier New', Courier, monospace;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  border: 1px solid #e5e7eb;
  user-select: none;
}

.poker-card:hover {
  transform: translateY(-8px) scale(1.05);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.15);
  border-color: #6366f1;
}

.card-corner {
  font-size: 20px;
  line-height: 1;
}

.card-corner.bottom {
  transform: rotate(180deg);
}

.card-center {
  align-self: center;
  font-size: 40px;
}

/* 中间花色也放大 */

/* === 控制区样式 === */
.control-area {
  padding: 30px 20px;
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
}

/* === 2. 输入框变窄 === */
.input-wrapper {
  max-width: 320px;
  /* 限制宽度 */
  margin: 0 auto 25px auto;
}

.large-text-input :deep(input) {
  text-align: center;
  font-size: 22px;
  font-weight: bold;
  font-family: monospace;
}

/* === 3. 键盘美化 === */
.keypad-area {
  max-width: 400px;
  margin: 0 auto 30px auto;
}

.op-btn {
  font-size: 20px;
  font-weight: bold;
  width: 50px;
  height: 50px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.btn-toolbar {
  display: flex;
  justify-content: space-between;
  margin-top: 15px;
}

.feedback-box {
  margin-top: 15px;
}

/* === 侧边栏样式 === */
.side-panel {
  height: 100%;
  border-radius: 8px;
}

.empty-state {
  padding: 30px 0;
  text-align: center;
}

/* 排行榜 */
.rank-item {
  display: flex;
  align-items: center;
  padding: 5px 0;
}

.rank-num {
  width: 24px;
  height: 24px;
  line-height: 24px;
  text-align: center;
  border-radius: 50%;
  background: #eee;
  margin-right: 10px;
  font-weight: bold;
  font-size: 12px;
  color: #666;
}

.rank-1 {
  background: #ffd700;
  color: #fff;
}

.rank-2 {
  background: #c0c0c0;
  color: #fff;
}

.rank-3 {
  background: #cd7f32;
  color: #fff;
}

.rank-info {
  flex: 1;
  display: flex;
  justify-content: space-between;
}

.rank-score {
  font-weight: bold;
  color: #18a058;
}
</style>
