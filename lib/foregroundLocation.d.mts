type Settings={
 is_available:boolean;
 available_until:string|null;
 location_mode:string;
};
export function createForegroundLocationController<Position>(deps:{
 readSettings:()=>Promise<Settings|null>;
 checkPermission:()=>Promise<boolean>;
 watch:(callback:(position:Position)=>void)=>Promise<{remove:()=>void}>;
 publish:(position:Position)=>Promise<void>;
 now?:()=>number;
}):{
 refresh:(invalidate?:boolean)=>Promise<void>;
 setForeground:(foreground:boolean)=>Promise<void>;
 dispose:()=>void;
};
