<script setup lang="ts">
defineEmits(["library", "backup", "import"]);
</script>
<template>
  <header>
    <strong
      ><svg width="31" height="27" viewBox="0 0 32 27" fill="currentColor">
        <path
          d="M0 26 13 1h6L6 26Zm10 0 11-21 3 6-8 15Zm10 0 6-11 6 11z"
        /></svg
      >Agora</strong
    ><button @click="$emit('library')">资料库</button
    ><small>个人知识工作台</small><b></b
    ><button @click="$emit('backup')">导出资料</button
    ><button class="primary" @click="$emit('import')">＋ 导入文章</button>
  </header>
</template>
