import {theme} from './theme';

// Individual workspaces share the native iOS / Android type system. Use size,
// spacing and colour for hierarchy; reserve semibold for headings and actions
// rather than making form labels, badges and all values bold.
const C=theme.colors;
const headingFont=theme.font?.heading;
const bodyFont=theme.font?.body;
export const toolInterface={
 header:{paddingHorizontal:16,paddingTop:12,paddingBottom:14,gap:12},
 back:{width:44,height:44,borderRadius:22,backgroundColor:C.white,borderWidth:1,borderColor:C.line},
 breadcrumb:{paddingHorizontal:12,minHeight:44,borderRadius:22,backgroundColor:C.white,borderWidth:1,borderColor:C.line,alignSelf:'flex-start' as const},
 title:{fontFamily:headingFont,fontSize:27,lineHeight:33,fontWeight:'600' as const,letterSpacing:-.45},
 kicker:{fontFamily:bodyFont,fontSize:11,lineHeight:15,fontWeight:'500' as const,letterSpacing:.3},
 content:{paddingHorizontal:16},
 panel:{borderRadius:18,borderWidth:1,borderColor:C.line,shadowOpacity:0,elevation:0},
 hero:{borderRadius:22},
 section:{fontFamily:headingFont,fontSize:18,lineHeight:24,fontWeight:'600' as const,letterSpacing:-.15},
 label:{fontFamily:bodyFont,fontSize:13,lineHeight:18,fontWeight:'500' as const},
 input:{minHeight:50,borderRadius:12,borderWidth:1,borderColor:'#D3DEDA',backgroundColor:C.white,paddingHorizontal:13,paddingVertical:11,fontFamily:bodyFont,fontWeight:'400' as const,fontSize:15},
 primary:{minHeight:52,borderRadius:26},
 primaryText:{fontFamily:bodyFont,fontSize:15,fontWeight:'600' as const},
 secondary:{minHeight:46,borderRadius:23},
 smallAction:{minHeight:44,borderRadius:22},
 result:{backgroundColor:C.tealTint,borderRadius:18,borderWidth:1,borderColor:'#CFDFDA',padding:16,gap:12},
 resultValue:{fontFamily:theme.font?.numeric,fontSize:19,fontWeight:'600' as const,color:C.teal},
 footer:{paddingHorizontal:16,paddingTop:12,paddingBottom:12,borderTopWidth:1,borderTopColor:C.line,backgroundColor:C.white},
} as const;
