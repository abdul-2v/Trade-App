export function createMotionPreference(read:()=>Promise<boolean>):{
 snapshot:()=>boolean;
 subscribe:(notify:()=>void)=>(()=>void);
 change:(enabled:boolean)=>void;
 refresh:()=>Promise<void>;
};
