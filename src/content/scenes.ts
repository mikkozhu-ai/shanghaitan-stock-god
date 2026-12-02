export const scenes = {
  bund: { label: '外滩', landmark: '外滩 · 中山东一路', src: './art/scene_bund_road.png' },
  wutong: { label: '梧桐区', landmark: '浦西 · 梧桐区街景', src: './art/scene_wutong_street.png' },
  jingan: { label: '静安寺', landmark: '静安寺 · 南京西路', src: './art/scene_jingan_temple.png' },
  qiantan: { label: '前滩', landmark: '浦东 · 前滩国际商务区', src: './art/scene_qiantan_night.png' },
  lujiazui: { label: '陆家嘴', landmark: '陆家嘴 · 黄浦江堤', src: './art/scene_lujiazui_night.png' },
} as const

export type ShanghaiScene = (typeof scenes)[keyof typeof scenes]
