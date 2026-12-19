import {Download} from 'lucide-react'

export function WindowsDownload(){
  return <div className="windows-download">
    <a className="btn compact" href="./ClashHub-Windows-x64.zip" download>
      <Download size={16}/>ClashHub für Windows (x64)
    </a>
    <p className="small muted">ZIP entpacken und <b>ClashHub.exe</b> starten. Dein PC fragt Supercell direkt ab. Die lokale Version hat einen eigenen Browserspeicher. <a className="purple underline" href="https://github.com/SHaagmann/Clash-Of-Hub/blob/main/desktop/README.md" target="_blank" rel="noreferrer">Anleitung und Datenübernahme</a></p>
  </div>
}
