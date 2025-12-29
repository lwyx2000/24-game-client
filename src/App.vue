<template>
  <n-config-provider>
    <!-- 所有的 Provider 必须包裹在 GameView 外层 -->
    <n-message-provider>
      <n-dialog-provider>
        <n-notification-provider>
          <GameView />
        </n-notification-provider>
      </n-dialog-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup>
import GameView from './components/GameView.vue'
</script>
