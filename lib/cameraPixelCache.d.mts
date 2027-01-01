type PixelImage={gray:Uint8Array;width:number;height:number};
export function createPhotoPixelCache():{
 read<T extends {uri:string;width:number;height:number}>(owner:string|null,photo:T,reader:(photo:T)=>PromiseLike<PixelImage>|PixelImage,variant?:string):Promise<PixelImage>;
 clear():void;
 version():number;
};
