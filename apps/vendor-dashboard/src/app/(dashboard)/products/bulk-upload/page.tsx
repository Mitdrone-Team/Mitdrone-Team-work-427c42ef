'use client';

import { useAuth } from '@mitdrone/auth';
import { useCategories, useCreateProduct } from '@mitdrone/sdk';
import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader, toast } from '@mitdrone/ui';
import { Download, FileUp } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const HEADERS = [
  'title',
  'shortDescription',
  'description',
  'kind',
  'listingType',
  'condition',
  'brand',
  'categoryId',
  'price',
  'sku',
  'quantity',
];
type CsvProduct = {
  title: string;
  shortDescription: string;
  description: string;
  kind: 'drone' | 'accessory' | 'spare_part' | 'payload' | 'equipment';
  listingType: 'sale' | 'rent';
  condition: 'new' | 'used' | 'refurbished';
  brand: string;
  categoryIds: string[];
  priceMajor: number;
  sku: string;
  quantity: number;
  lowStockThreshold: number;
  tags: string[];
  images: { url: string; alt: string }[];
};

function parseCsv(source: string) {
  return source
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const cells: string[] = [];
      let cell = '';
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' && line[i + 1] === '"' && quoted) {
          cell += '"';
          i++;
        } else if (char === '"') quoted = !quoted;
        else if (char === ',' && !quoted) {
          cells.push(cell.trim());
          cell = '';
        } else cell += char;
      }
      cells.push(cell.trim());
      return cells;
    });
}

export default function BulkUploadPage() {
  const [rows, setRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const { user } = useAuth();
  const create = useCreateProduct(user?.vendorId ?? '');
  const categories = useCategories();
  const backendOnly = process.env.NEXT_PUBLIC_ENABLE_MOCKS === 'false';
  const importRows = async () => {
    if (!user?.vendorId || rows.length < 2) return;
    const headers = rows[0]?.map((value) => value.toLowerCase()) ?? [];
    const indices = HEADERS.map((key) => headers.indexOf(key.toLowerCase()));
    if (indices.some((index) => index < 0))
      return toast.error(`CSV must contain: ${HEADERS.join(', ')}`);
    setImporting(true);
    let created = 0;
    try {
      for (const row of rows.slice(1)) {
        const value = (name: string) => row[indices[HEADERS.indexOf(name)] ?? -1]?.trim() ?? '';
        const priceMajor = Number(value('price'));
        const quantity = Number(value('quantity'));
        if (
          !value('title') ||
          !value('categoryId') ||
          !Number.isFinite(priceMajor) ||
          priceMajor <= 0 ||
          !Number.isInteger(quantity) ||
          quantity < 0
        )
          throw new Error(
            `Invalid product row ${created + 2}: check title, categoryId, price and quantity.`,
          );
        await create.mutateAsync({
          title: value('title'),
          shortDescription: value('shortDescription'),
          description: value('description'),
          kind: value('kind') as CsvProduct['kind'],
          listingType: value('listingType') as CsvProduct['listingType'],
          condition: value('condition') as CsvProduct['condition'],
          brand: value('brand'),
          categoryIds: [value('categoryId')],
          priceMajor,
          sku: value('sku'),
          quantity,
          lowStockThreshold: 2,
          tags: [],
          images: [],
        } satisfies CsvProduct);
        created++;
      }
      toast.success(`${created} product${created === 1 ? '' : 's'} imported`);
      setRows([]);
      setFileName('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Import failed');
      if (created)
        toast.error(`${created} earlier row${created === 1 ? '' : 's'} were already imported`);
    } finally {
      setImporting(false);
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Upload"
        description="Upload multiple product listings from a CSV file."
      />
      <Card>
        <CardHeader>
          <CardTitle>Upload product CSV</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground text-sm">
            Use the template columns: {HEADERS.join(', ')}. Category IDs must match Mitdrone product
            categories.
          </p>
          {categories.data?.length ? (
            <p className="text-muted-foreground text-xs">
              Available categories:{' '}
              {categories.data.map((category) => `${category.name} (${category.id})`).join(', ')}
            </p>
          ) : null}
          <label className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center">
            <FileUp className="text-muted-foreground size-8" />
            <span className="text-sm font-medium">Choose a CSV file</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                setFileName(file.name);
                setRows(parseCsv(await file.text()));
                event.target.value = '';
              }}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                const blob = new Blob([`${HEADERS.join(',')}\n`], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'mitdrone-products-template.csv';
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download /> Download template
            </Button>
            <Button asChild variant="ghost">
              <Link href="/products">Back to products</Link>
            </Button>
          </div>
          {backendOnly ? (
            <p className="text-warning text-sm">
              Bulk product creation is not available on the live offers API yet. You can preview CSV
              files here; add listings from the product form.
            </p>
          ) : null}
        </CardContent>
      </Card>
      {rows.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Preview: {fileName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody>
                {rows.slice(0, 21).map((row, i) => (
                  <tr key={i} className="border-b">
                    {row.map((cell, j) => (
                      <td key={j} className="p-2">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-muted-foreground text-xs">
              {Math.max(0, rows.length - 1)} data rows found.
            </p>
            {!backendOnly ? (
              <Button
                loading={importing}
                disabled={rows.length < 2 || !user?.vendorId}
                onClick={() => void importRows()}
              >
                Import products
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
