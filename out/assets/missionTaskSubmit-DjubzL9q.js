import{ab as M,s as f}from"./index-CzX4FtOS.js";import{a as S}from"./s3-storage---7K7eP8.js";import{n as T}from"./missionNotificationService-y3wh9PLt.js";async function R(g){var $;const{userEmail:_,selectedEmpId:o,primaryEmployee:E,selectedOthers:s,missionType:n,missionFor:u,subject:m,detail:h,remark:l,fromDate:y,toDate:w,totalDays:b,attachmentFile:r}=g;let d=null;if(r)try{d=(await S(r,"missions/attachments")).url}catch(t){console.warn("Failed to upload mission attachment to AWS S3:",t)}let p=o;if(_){const t=M(f.from("employees").select("id").limit(1),_),{data:c}=await t;c&&c.length>0&&(p=c[0].id)}const I=Array.from(new Set([o,...s.map(t=>t.id)]));let e=h.trim();n&&(e=`Type: ${n} (${u.toUpperCase()})

${e}`),l.trim()&&(e+=`

Remark: ${l.trim()}`),s.length>0&&(e+=`

Team: ${s.map(t=>`${t.last_name} ${t.first_name}`).join(", ")}`),d?e+=`

Attachment: ${d}`:r&&(e+=`

Attachment: ${r.name}`);const F=I.map(t=>({title:m.trim(),description:e,assigned_to:t,assigned_by:p,status:"todo",priority:"high",due_date:w||y||null,is_outside_work:!0,work_status:null})),{data:i,error:k}=await f.from("tasks").insert(F).select("id");if(k)throw k;if(i&&i.length>0)for(const t of i)await f.from("task_activities").insert({task_id:t.id,actor_id:p,action:"created",field:"task",new_value:`Mission: ${m.trim()}`});const a=E||{id:o,first_name:"Staff",last_name:"Member"};T({missionTitle:m.trim(),missionType:n,missionFor:u,priority:"high",fromDate:y,toDate:w,totalDays:b,detail:h,remark:l,primaryEmployee:{id:a.id,first_name:a.first_name,last_name:a.last_name,role:a.role,department:a.department,email:a.email,phone:a.phone},teamMembers:s.map(t=>({id:t.id,first_name:t.first_name,last_name:t.last_name,role:t.role,department:t.department,email:t.email,phone:t.phone})),taskId:(($=i==null?void 0:i[0])==null?void 0:$.id)||null}).catch(t=>console.warn("Failed to send mission invitation notifications:",t))}export{R as s};
