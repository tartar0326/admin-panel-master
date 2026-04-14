import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseClient";
import { prepareStorageBufferForUpload } from "@/lib/prepare-storage-file";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const fileType = formData.get("fileType") as string | null;
    const marketId = formData.get("marketId") as string | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "파일이 제공되지 않았습니다." }, { status: 400 });
    }
    if (!fileType) {
      return NextResponse.json({ success: false, error: "파일 타입이 제공되지 않았습니다." }, { status: 400 });
    }
    if (!marketId) {
      return NextResponse.json({ success: false, error: "마켓 ID가 제공되지 않았습니다." }, { status: 400 });
    }

    let prepared;
    try {
      prepared = await prepareStorageBufferForUpload(file);
    } catch (prepErr: unknown) {
      const msg = prepErr instanceof Error ? prepErr.message : "파일 처리에 실패했습니다.";
      return NextResponse.json({ success: false, error: msg }, { status: 400 });
    }

    const fileName = `${fileType}-${Date.now()}-${Math.random().toString(36).substring(7)}.${prepared.fileExtension}`;
    const filePath = `${marketId}/${fileName}`;

    const { error } = await supabaseAdmin.storage
      .from("applications")
      .upload(filePath, prepared.buffer, {
        contentType: prepared.contentType,
        upsert: true,
      });

    if (error) {
      console.error("마켓 파일 업로드 오류:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const { data: urlData } = supabaseAdmin.storage.from("applications").getPublicUrl(filePath);
    return NextResponse.json({ success: true, url: urlData.publicUrl, name: file.name });
  } catch (error: any) {
    console.error("마켓 파일 업로드 실패:", error);
    return NextResponse.json(
      { success: false, error: error.message || "파일 업로드에 실패했습니다." },
      { status: 500 }
    );
  }
}
