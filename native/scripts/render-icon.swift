import AppKit
let input=CommandLine.arguments[1],output=CommandLine.arguments[2]
let side=1024
let image=NSImage(contentsOfFile:input)!
let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:side,pixelsHigh:side,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)
image.draw(in:NSRect(x:0,y:0,width:side,height:side))
NSGraphicsContext.restoreGraphicsState()
try rep.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:output))
print("Rendered approved mascot at 1024px")
