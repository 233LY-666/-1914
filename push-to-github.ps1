# 一键推送到 GitHub（在本仓库目录运行）
#
# 1. 先在浏览器里登录 GitHub（Edge / Chrome / Tabbit 均可）。
# 2. 打开 https://github.com/new 新建仓库：
#      名称：jiyuan-1914
#      可见性：Public
#      不要勾选 "Add a README file"（本仓库已有）
# 3. 把下面第一行的 <你的用户名> 换成你的 GitHub 账号名，然后保存。
#    在 PowerShell 中执行本脚本：
#      powershell -ExecutionPolicy Bypass -File push-to-github.ps1
#
# 注意：首次推送时弹出的浏览器登录窗口需要用你的账号确认一次。
# 本脚本只推送本仓库，不会影响其它项目。

param(
  [string]$Owner = '<你的用户名>',
  [string]$Repo  = 'jiyuan-1914'
)

$ErrorActionPreference = 'Stop'
if ($Owner -like '<*') { throw '请先把 <你的用户名> 替换成你的 GitHub 账号名。' }

$origin = "https://github.com/$Owner/$Repo.git"
if ((git remote) -contains 'origin') { git remote set-url origin $origin }
else { git remote add origin $origin }

git push -u origin main

Write-Host ''
Write-Host "已推送。仓库地址：https://github.com/$Owner/$Repo" -ForegroundColor Green
Write-Host '如需公开可玩页面，在仓库 Settings → Pages 选择 main 分支，站点入口是 index.html。'