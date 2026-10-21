function n(e){const t=(e||"").replace(/\D/g,"");return t?t.startsWith("855")?`+${t}`:t.startsWith("0")?`+855${t.slice(1)}`:e.trim().startsWith("+")?`+${t}`:`+855${t}`:""}function a(e){const t=(e||"").replace(/\D/g,"");return t.length===9&&t.startsWith("0")?`${t.slice(0,3)} ${t.slice(3,6)} ${t.slice(6)}`:t.length===10&&t.startsWith("0")?`${t.slice(0,3)} ${t.slice(3,6)} ${t.slice(6)}`:e}function o({name:e,phone:t,inviteLink:r,appName:s="HR System"}){const i=a(t);return`👋 Hello ${e||"there"},

You have been invited to join ${s}!

Please tap the link below to activate your account and set up your password:
👉 ${r}

📱 Phone: ${i}
⏱ This setup link is valid for 24 hours and can only be used once.

After setting your password, you can sign in directly with your phone number and password.`}function c(e){return`https://t.me/${n(e)}`}export{o as b,c,a as f,n as t};
