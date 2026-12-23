<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const LISTED = ['dog', 'cat', 'rabbit', 'bird', 'rodent', 'horse', 'reptile', 'fish', 'farm', 'other'];

    private const SYNONYMS = ['cão' => 'dog', 'cachorro' => 'dog', 'gato' => 'cat'];

    public function up(): void
    {
        Schema::table('pets', function (Blueprint $table): void {
            $table->string('species_name', 60)->nullable();
            $table->boolean('wild')->default(false);
        });

        foreach (DB::table('pets')->distinct()->pluck('species') as $current) {
            $normalized = mb_strtolower(trim($current));
            $species = self::SYNONYMS[$normalized] ?? $normalized;

            if ($species === $current && in_array($species, self::LISTED, true)) {
                continue;
            }

            // Unlisted values keep their original text as the species name.
            DB::table('pets')->where('species', $current)->update(
                in_array($species, self::LISTED, true)
                    ? ['species' => $species]
                    : ['species' => 'other', 'species_name' => mb_substr(trim($current), 0, 60)]
            );
        }
    }

    public function down(): void
    {
        DB::table('pets')->where('species', 'other')->whereNotNull('species_name')
            ->update(['species' => DB::raw('species_name')]);

        Schema::table('pets', function (Blueprint $table): void {
            $table->dropColumn(['species_name', 'wild']);
        });
    }
};
