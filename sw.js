const notificationDatabase="maithe-notification-history";
const notificationStore="notifications";

function openNotificationDatabase(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(notificationDatabase,1);
    request.onupgradeneeded=()=>{
      if(!request.result.objectStoreNames.contains(notificationStore)){
        request.result.createObjectStore(notificationStore,{keyPath:"id"});
      }
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}

async function saveNotification(entry){
  const database=await openNotificationDatabase();
  return new Promise((resolve,reject)=>{
    const transaction=database.transaction(notificationStore,"readwrite");
    const store=transaction.objectStore(notificationStore);
    store.put(entry);
    const request=store.getAll();
    request.onsuccess=()=>{
      request.result
        .sort((a,b)=>b.receivedAt.localeCompare(a.receivedAt))
        .slice(50)
        .forEach(item=>store.delete(item.id));
    };
    transaction.oncomplete=()=>{database.close();resolve()};
    transaction.onerror=()=>{database.close();reject(transaction.error)};
    transaction.onabort=()=>{database.close();reject(transaction.error)};
  });
}

self.addEventListener("push",event=>{
  const message=event.data?event.data.json():{};
  const notification={
    id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title:message.title||"Lembrete de pedido",
    body:message.body||"Há um pedido que ainda precisa de atenção.",
    receivedAt:new Date().toISOString(),
    url:message.url||"./index.html"
  };
  event.waitUntil((async()=>{
    await self.registration.showNotification(notification.title,{
      body:notification.body,
      icon:"./logo.png",
      badge:"./logo.png",
      data:{url:notification.url}
    });
    try{
      await saveNotification(notification);
    }catch(error){
      console.error("Could not save push notification history:",error);
    }
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    windows.forEach(client=>client.postMessage({type:"PUSH_NOTIFICATION_RECEIVED"}));
  })());
});

self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const url=new URL(event.notification.data?.url||"./index.html",self.location.href).href;
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of windows){
      if("focus" in client){await client.focus();return}
    }
    if(self.clients.openWindow)await self.clients.openWindow(url);
  })());
});
