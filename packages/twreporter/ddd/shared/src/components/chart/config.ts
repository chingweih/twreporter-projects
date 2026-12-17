import { z } from 'zod'

export const showXAxisSchema = z.boolean().meta({ title: '顯示 X 軸' })

export const chartBackdropSchema = z.boolean().meta({
  title: '圖表底色與內距',
  description: '關閉後，移除圖表區域的背景色與 padding。',
})
