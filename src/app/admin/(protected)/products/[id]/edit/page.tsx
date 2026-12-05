import { ProductEditor } from "@/components/admin/ProductEditor";

export default async function EditProductPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  return <ProductEditor productId={id} />;
}
