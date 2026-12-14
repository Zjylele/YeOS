<script setup lang="ts">
defineProps<{ name: string }>()
</script>
<template>
  <svg viewBox="0 0 32 32" shape-rendering="crispEdges" class="pixel" aria-hidden="true" fill="#191927">
    <g v-if="name === 'pc'">
      <path d="M5 1h22v1h2v2h1v19h-1v2h-2v2h2v2h1v3H2v-3h1v-2h2v-2H3v-2H2V4h1V2h2z" />
      <path fill="#fffdf1" d="M5 3h22v1h1v18h-1v1H5v-1H4V4h1z" />
      <path fill="#dfd5c5" d="M6 4h21v18h-1v1H5V5h1z" />
      <path fill="#a49bad" d="M27 5h1v17h-1v2H5v-1h21v-1h1z" />
      <path d="M7 5h18v1h1v13h-1v1H7v-1H6V6h1zM20 21h5v1h-5zM7 25h18v2H7z" />
      <path fill="#62caff" d="M8 7h16v11H8z" />
      <path fill="#95e7ff" d="M9 8h13v1h1v7h-1v1H9z" />
      <path fill="white" d="M9 8h4v1h-3v2H9zM5 28h22v2H5z" />
      <path d="M12 10h2v3h-2zM18 10h2v3h-2zM13 14h1v1h4v-1h1v1h-1v1h-4v-1h-1zM7 28h18v1H7z" />
      <path fill="#ff8d9c" d="M10 13h2v1h-2zM20 13h2v1h-2z" />
      <path fill="#41be68" d="M7 21h2v1H7z" />
      <path fill="#a49bad" d="M5 29h3v1H5zM10 29h3v1h-3zM19 29h3v1h-3zM24 29h3v1h-3z" />
    </g>
    <g v-else-if="name === 'folder'">
      <path d="M2 5h1V4h11v1h2v2h11v1h2v5h3v6h-1v5h-1v4H2v-1H0V7h2z" />
      <path fill="#ed9727" d="M2 7h2V6h9v1h2v2h12v16H2z" />
      <path fill="#fff194" d="M2 7h2V6h9v1h2v2h12v1H3v13H2z" />
      <path d="M5 11h4V8h9V5h7v1h1v2h1v12H5z" />
      <path fill="white" d="M7 12h4V9h8V7h5v2h1v9H7z" />
      <path fill="#94c1ff" d="M10 13h13v1H10zM14 11h8v1h-8z" />
      <path d="M3 13h27v4H5v5H3z" />
      <path fill="#ffcb41" d="M5 15h25v3h-1v5h-1v3H3v-4h1v-4h1z" />
      <path fill="#fff3a9" d="M5 15h24v1H6v3H5v4H4v2H3v-3h1v-4h1z" />
      <path fill="#e49531" d="M5 25h22v-3h1v4H5z" />
    </g>
    <g v-else-if="name === 'web' || name === 'disc'">
      <path d="M11 1h10v1h3v2h3v2h2v4h2v12h-2v4h-2v2h-3v2h-3v1H11v-1H8v-2H5v-2H3v-4H1V10h2V6h2V4h3V2h3z" />
      <circle cx="16" cy="16" r="13.5" :fill="name === 'disc' ? '#ccafff' : '#3887ff'" />
      <circle cx="15" cy="15" r="11.5" :fill="name === 'disc' ? '#ede3ff' : '#62cfff'" />
      <path
        v-if="name === 'web'"
        fill="#55d886"
        stroke="#193043"
        stroke-width="1"
        d="M4 10h3V7h4V5h6v3h-3v3h-3v4H7v2H4zM11 17h6v2h3v4h-3v4h-3v-5h-3zM22 6v4h-3v3h4v3h2v3h3v-7h-2V8z"
      />
      <path v-else fill="#fff" d="M7 7h5l4 9-10-4zM25 24h-5l-4-8 10 4z" />
      <circle v-if="name === 'disc'" cx="16" cy="16" r="4" fill="#fff" stroke="#191927" stroke-width="2" />
      <path fill="#fff" d="M10 5h4v2h-4zM7 7h3v2H7zM6 9h2v3H6z" />
    </g>
    <g v-else-if="name === 'game'">
      <path
        d="M15 1h8v2h-6v6h9v2h2v3h2v5h1v4h1v5h-2v2h-6v-2h-2v-2h-2v-2h-8v2h-2v2H8v2H2v-2H0v-5h1v-4h1v-5h2v-3h2V9h9z"
      />
      <path fill="#b2a5fe" d="M6 11h20v2h1v2h1v5h1v4h1v4h-6v-2h-2v-2h-2v-2h-8v2h-2v2H8v2H2v-5h1v-5h1v-4h2z" />
      <path fill="#ebe7ff" d="M6 11h19v2H7v2H5v5H4v-6h2z" />
      <path d="M8 14h3v3h3v2h-3v3H8v-3H5v-2h3z" />
      <circle cx="21" cy="19" r="2.4" fill="#ff566f" stroke="#191927" />
      <circle cx="25" cy="15" r="2.4" fill="#ffce40" stroke="#191927" />
    </g>
    <g v-else-if="name === 'tools'">
      <path d="M10 1h12v5h-2v7h2v3h2v3h2v3h2v3h1v4h-2v2H5v-2H3v-4h1v-3h2v-3h2v-3h2v-3h2V6h-2z" />
      <path
        fill="#d8faff"
        d="M12 3h8v1h-2v10h2v3h2v3h2v3h2v3h1v2h-2v1H7v-1H5v-2h1v-3h2v-3h2v-3h2v-3h2V4h-2z"
      />
      <path fill="#9944ee" d="M11 19h4v-2h5v3h3v3h2v3h1v2H6v-3h2v-3h3z" />
      <path fill="#e7acff" d="M11 20h5v-2h4v2h-3v2h-5v2h-2v-2h1z" />
      <path fill="white" d="M14 5h2v9h-2zM9 24h2v2H9zM17 22h2v2h-2z" />
    </g>
    <g v-else-if="name === 'gear'">
      <path
        fill="#b9c4d7"
        stroke="#141624"
        stroke-width="2"
        d="M13 2h6v4l3 1 3-3 4 5-3 3 1 2h4v5h-4l-1 2 3 3-4 4-3-3-3 1v4h-6v-4l-3-1-3 3-4-4 3-3-1-2H1v-5h4l1-2-3-3 4-5 3 3 3-1z"
      />
      <circle cx="16" cy="16" r="7" fill="#fefeff" />
      <circle cx="16" cy="16" r="5.4" stroke="#141624" stroke-width="2" fill="#8598b7" />
    </g>
    <g v-else-if="name === 'heart'">
      <path
        stroke="#191927"
        stroke-width="2"
        fill="#ff647f"
        d="M2 8h3V5h8v3h6V5h8v3h3v9h-3v3h-3v3h-4v3h-3v2h-2v-2h-3v-3H8v-3H5v-3H2z"
      />
      <path fill="white" d="M6 9h5v2H8v3H6z" />
    </g>
    <path
      v-else
      fill="#ffce42"
      stroke="#171823"
      stroke-width="2"
      d="M14 2h4v5h2v4h10v4h-3v3h-4v4h2v7h-5v-3h-8v3H7v-7h2v-4H5v-3H2v-4h10V7h2z"
    />
  </svg>
</template>
