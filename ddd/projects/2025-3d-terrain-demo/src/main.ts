import { mount } from 'svelte'
import App from './App.svelte'
import './wc/Terrain.wc.svelte'

const target = document.getElementById('twreporter-3d-terrain')
if (!target) throw new Error('Missing #twreporter-3d-terrain mount point')

const app = mount(App, {
  target,
})

export default app
