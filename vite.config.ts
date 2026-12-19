import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({mode})=>({
  base:'./',
  plugins:[react(),tailwindcss(),{
    name:'clashhub-privacy',
    apply:'build',
    transformIndexHtml(){
      return [{tag:'meta',injectTo:'head-prepend',attrs:{
        'http-equiv':'Content-Security-Policy',
        content:"default-src 'self'; connect-src 'self'"+(mode==='desktop'?'':' https://api.clashofclans.com https://api.ipify.org')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'"
      }}]
    },
  },VitePWA({
    disable:mode==='desktop',
    registerType:'autoUpdate',
    includeAssets:['crest.svg','icon-192.png','icon-512.png'],
    workbox:{
      globPatterns:['**/*.{html,css,js,webp,woff2,svg,png,json}'],
      cleanupOutdatedCaches:true,
    },
    manifest:{
      name:'ClashHub – Dorfplaner',short_name:'ClashHub',
      description:'Deine Dörfer, Fortschritte und Upgrades für Clash of Clans.',
      lang:'de',start_url:'./',scope:'./',display:'standalone',
      theme_color:'#10111b',background_color:'#10111b',
      icons:[192,512].map(size=>({src:'icon-'+size+'.png',sizes:size+'x'+size,type:'image/png'})),
      shortcuts:[
        {name:'Upgrade-Planer',url:'./#planner'},
        {name:'Fortschritt',url:'./#progress'},
        {name:'Ressourcen',url:'./#resources'}
      ]
    }
  })]
}))
