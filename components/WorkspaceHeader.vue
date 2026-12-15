<script setup lang="ts">
defineProps<{ expanded: boolean; focused: boolean; compact: boolean }>();
defineEmits(["focus", "reset", "library", "backup", "import"]);
</script>
<template>
  <header>
    <strong
      ><svg width="31" height="27" viewBox="0 0 32 27" fill="currentColor">
        <path
          d="M0 26 13 1h6L6 26Zm10 0 11-21 3 6-8 15Zm10 0 6-11 6 11z"
        /></svg
      >Agora</strong
    ><button
      :title="expanded ? '收起资料库' : '展开资料库'"
      :aria-expanded="expanded"
      @click="$emit('library')"
    >
      资料库</button
    ><b></b
    ><template v-if="!compact">
      <button :aria-pressed="focused" @click="$emit('focus')">
        {{ focused ? "退出专注" : "专注阅读" }}
      </button>
      <button @click="$emit('reset')">重置布局</button> </template
    ><b class="divide"></b><button @click="$emit('backup')">导出资料</button
    ><button class="primary" @click="$emit('import')">＋ 导入文章</button>
  </header>
</template>
